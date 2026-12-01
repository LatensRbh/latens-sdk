import { calculateDeterministicComputeCost } from "./calculator.js";
import { roundUsd } from "./normalizer.js";
import { calculateEffectiveDeskFeeBps } from "./standing.js";
import type {
  HolderTierId,
  LlmQuantization,
  LlmSizingInput,
  LlmSizingRecommendation,
  LlmSizingResult,
  NormalizedGpuOffer,
  OfferTcoComparisonOptions,
  OfferTcoComparisonResult,
  RankedGpuOfferTco,
  SettlementAsset,
} from "./types.js";

const BYTES_PER_PARAM: Record<LlmQuantization, number> = {
  fp32: 4.0,
  fp16: 2.0,
  bf16: 2.0,
  fp8: 1.0,
  int8: 1.0,
  q8_0: 1.06,
  q4_k_m: 0.6,
  int4: 0.55,
};

const KV_BYTES_PER_ELEMENT: Record<"fp16" | "fp8" | "int8", number> = {
  fp16: 2.0,
  fp8: 1.0,
  int8: 1.0,
};

const HARDWARE_TEMPLATES: ReadonlyArray<{
  gpuModel: string;
  vramPerGpuGb: number;
  validCounts: readonly number[];
  notes: string;
}> = [
  {
    gpuModel: "RTX 3090",
    vramPerGpuGb: 24,
    validCounts: [1, 2, 4],
    notes: "Cost-efficient 24 GB consumer tier for quantized inference.",
  },
  {
    gpuModel: "RTX 4090",
    vramPerGpuGb: 24,
    validCounts: [1, 2, 4, 8],
    notes: "High throughput 24 GB PCIe nodes for inference and LoRA fine-tuning.",
  },
  {
    gpuModel: "L40S",
    vramPerGpuGb: 48,
    validCounts: [1, 2, 4, 8],
    notes: "48 GB datacenter FP8 accelerator suited for mid-size LLMs.",
  },
  {
    gpuModel: "A100 SXM",
    vramPerGpuGb: 80,
    validCounts: [1, 2, 4, 8],
    notes: "80 GB HBM2e with NVLink for production inference and training.",
  },
  {
    gpuModel: "H100 SXM",
    vramPerGpuGb: 80,
    validCounts: [1, 2, 4, 8],
    notes: "80 GB HBM3 with Transformer Engine FP8 and high-bandwidth NVLink.",
  },
  {
    gpuModel: "H200",
    vramPerGpuGb: 141,
    validCounts: [1, 2, 4, 8],
    notes: "141 GB HBM3e for long-context 70B+ and 405B models with fewer nodes.",
  },
  {
    gpuModel: "B200",
    vramPerGpuGb: 192,
    validCounts: [1, 2, 4, 8],
    notes: "192 GB HBM3e flagship cluster nodes for frontier training and MoE.",
  },
];

function estimateKvCacheGb(params: {
  parameterCountBillions: number;
  contextLength: number;
  batchSize: number;
  kvQuantization: "fp16" | "fp8" | "int8";
}): number {
  const { parameterCountBillions, contextLength, batchSize, kvQuantization } =
    params;

  /*
   * Deterministic GQA-aware heuristic matching modern Llama/Qwen/DeepSeek
   * transformer architectures:
   * - ~32 layers @ 7B, ~80 layers @ 70B, ~126 layers @ 405B
   * - Effective KV heads/dim scales sublinearly with parameter count due to GQA
   */
  const estimatedLayers = Math.max(
    24,
    Math.round(14 * Math.pow(parameterCountBillions, 0.42))
  );
  const kvHiddenDim = Math.max(
    512,
    Math.round(320 * Math.pow(parameterCountBillions, 0.34))
  );
  const bytesPerEl = KV_BYTES_PER_ELEMENT[kvQuantization];
  const bytes =
    2 * estimatedLayers * kvHiddenDim * contextLength * batchSize * bytesPerEl;

  return bytes / 1024 ** 3;
}

/**
 * Deterministically estimate GPU VRAM requirements for LLM inference,
 * LoRA/QLoRA fine-tuning, or full-parameter fine-tuning, and return
 * compatible multi-GPU hardware layouts.
 */
export function estimateLlmVramRequirements(
  input: LlmSizingInput
): LlmSizingResult {
  if (
    !Number.isFinite(input.parameterCountBillions) ||
    input.parameterCountBillions <= 0
  ) {
    throw new RangeError("parameterCountBillions must be greater than zero.");
  }

  const quantization: LlmQuantization = input.quantization ?? "bf16";
  const mode = input.mode ?? "inference";
  const contextLength = Math.max(512, Math.floor(input.contextLength ?? 8192));
  const batchSize = Math.max(1, Math.floor(input.batchSize ?? 1));
  const kvQuantization = input.kvCacheQuantization ?? "fp16";
  const headroomPct = Math.min(50, Math.max(5, input.headroomPct ?? 15));

  const bytesPerParam = BYTES_PER_PARAM[quantization];
  if (!bytesPerParam) {
    throw new TypeError(`Unsupported quantization: ${String(quantization)}`);
  }

  const weightsGb = (input.parameterCountBillions * 1e9 * bytesPerParam) / 1024 ** 3;
  const kvCacheGb = estimateKvCacheGb({
    parameterCountBillions: input.parameterCountBillions,
    contextLength,
    batchSize,
    kvQuantization,
  });

  let trainingOverheadGb = 0;
  if (mode === "lora_finetune") {
    /* Adapter weights + AdamW states on trainable LoRA ranks + activation checkpoints */
    const trainableParamRatio = 0.025;
    const adapterStatesGb =
      (input.parameterCountBillions * 1e9 * trainableParamRatio * 16) / 1024 ** 3;
    const activationsGb =
      (input.parameterCountBillions * 0.14 * Math.sqrt(contextLength / 4096)) *
      Math.sqrt(batchSize);
    trainingOverheadGb = adapterStatesGb + activationsGb;
  } else if (mode === "full_finetune") {
    /*
     * Mixed-precision AdamW (FP32 master weights + momentum + variance = 12 bytes/param)
     * plus BF16 gradients (2 bytes/param) and gradient-checkpointed activations.
     */
    const optimizerAndGradsGb =
      (input.parameterCountBillions * 1e9 * 14) / 1024 ** 3;
    const activationsGb =
      (input.parameterCountBillions * 0.25 * Math.sqrt(contextLength / 4096)) *
      Math.sqrt(batchSize);
    trainingOverheadGb = optimizerAndGradsGb + activationsGb;
  }

  const cudaContextGb = 1.5;
  const rawTotalGb = weightsGb + kvCacheGb + trainingOverheadGb + cudaContextGb;
  const runtimeOverheadGb = cudaContextGb + rawTotalGb * (headroomPct / 100);
  const minimumVramGb = roundUsd(rawTotalGb, 2);
  const recommendedVramGb = roundUsd(
    weightsGb + kvCacheGb + trainingOverheadGb + runtimeOverheadGb,
    2
  );

  const recommendedConfigs: LlmSizingRecommendation[] = [];
  for (const tpl of HARDWARE_TEMPLATES) {
    const count = tpl.validCounts.find(
      (c) => c * tpl.vramPerGpuGb >= recommendedVramGb
    );
    if (!count) continue;
    const totalVramGb = count * tpl.vramPerGpuGb;
    const utilizationPct = roundUsd((recommendedVramGb / totalVramGb) * 100, 1);
    recommendedConfigs.push({
      gpuModel: tpl.gpuModel,
      gpuCount: count,
      vramPerGpuGb: tpl.vramPerGpuGb,
      totalVramGb,
      estimatedUtilizationPct: utilizationPct,
      notes: tpl.notes,
    });
  }

  recommendedConfigs.sort((a, b) => {
    if (a.gpuCount !== b.gpuCount) return a.gpuCount - b.gpuCount;
    return a.totalVramGb - b.totalVramGb;
  });

  return {
    parameterCountBillions: input.parameterCountBillions,
    quantization,
    mode,
    contextLength,
    batchSize,
    kvCacheQuantization: kvQuantization,
    weightsGb: roundUsd(weightsGb, 2),
    kvCacheGb: roundUsd(kvCacheGb, 2),
    trainingOverheadGb: roundUsd(trainingOverheadGb, 2),
    runtimeOverheadGb: roundUsd(runtimeOverheadGb, 2),
    minimumVramGb,
    recommendedVramGb,
    recommendedConfigs,
  };
}

/**
 * Deterministically rank normalized GPU offers by total cost of ownership
 * (compute + persistent storage + outbound egress), with optional $LTNS
 * Private Compute Desk fee estimation.
 */
export function rankOffersByTco(
  offers: readonly NormalizedGpuOffer[],
  options: OfferTcoComparisonOptions
): OfferTcoComparisonResult {
  if (!Number.isFinite(options.durationHours) || options.durationHours <= 0) {
    throw new RangeError("durationHours must be greater than zero.");
  }

  const availableOnly = options.availableOnly ?? true;
  const confirmedOnly = options.confirmedOnly ?? false;
  const minTotalVramGb = Math.max(0, options.minTotalVramGb ?? 0);
  const storageGb = Math.max(0, options.storageGb ?? 0);
  const egressGb = Math.max(0, options.egressGb ?? 0);
  const fallbackStorageRate = Math.max(
    0,
    options.defaultStorageCostPerGbMonthUsd ?? 0.1
  );
  const fallbackEgressRate = Math.max(0, options.defaultEgressCostPerGbUsd ?? 0);
  const holderTier: HolderTierId = options.holderTier ?? "open";
  const settlementAsset: SettlementAsset = options.settlementAsset ?? "USDG";

  const feeSpec = calculateEffectiveDeskFeeBps(holderTier, settlementAsset);

  const eligible = offers.filter((offer) => {
    if (availableOnly && offer.availability_status === "unavailable") {
      return false;
    }
    if (confirmedOnly && offer.price_precision !== "confirmed_offer") {
      return false;
    }
    if (offer.total_vram_gb < minTotalVramGb) {
      return false;
    }
    return offer.hourly_price_usd > 0;
  });

  const rankedRaw: RankedGpuOfferTco[] = eligible.map((offer) => {
    const breakdown = calculateDeterministicComputeCost({
      hourlyRatePerInstanceUsd: offer.hourly_price_usd,
      instanceCount: 1,
      durationHours: options.durationHours,
      storageGb,
      storageCostPerGbMonthUsd:
        offer.storage_cost_per_gb_month_usd ?? fallbackStorageRate,
      egressGb,
      egressCostPerGbUsd: offer.egress_cost_per_gb_usd ?? fallbackEgressRate,
    });

    const estimatedDeskFeeUsd = roundUsd(
      breakdown.totalEstimatedUsd * (feeSpec.effectiveFeeBps / 10_000),
      4
    );

    return {
      offerId: offer.id,
      provider: offer.provider,
      gpuModel: offer.gpu_model,
      gpuCount: offer.gpu_count,
      totalVramGb: offer.total_vram_gb,
      region: offer.region,
      pricePrecision: offer.price_precision,
      productCategory: offer.product_category,
      hourlyPriceUsd: roundUsd(offer.hourly_price_usd, 4),
      pricePerGpuUsd: roundUsd(offer.price_per_gpu_usd, 4),
      breakdown,
      deskFeeBps: feeSpec.effectiveFeeBps,
      estimatedDeskFeeUsd,
      totalWithDeskFeeUsd: roundUsd(
        breakdown.totalEstimatedUsd + estimatedDeskFeeUsd,
        4
      ),
      savingsVsMostExpensiveUsd: 0,
      sourceUrl: offer.source_url,
    };
  });

  rankedRaw.sort(
    (a, b) => a.breakdown.totalEstimatedUsd - b.breakdown.totalEstimatedUsd
  );

  const cheapest = rankedRaw[0]?.breakdown.totalEstimatedUsd ?? 0;
  const mostExpensive =
    rankedRaw[rankedRaw.length - 1]?.breakdown.totalEstimatedUsd ?? 0;

  const ranked = rankedRaw.map((entry) => ({
    ...entry,
    savingsVsMostExpensiveUsd: roundUsd(
      Math.max(0, mostExpensive - entry.breakdown.totalEstimatedUsd),
      4
    ),
  }));

  const spreadMultiplier =
    cheapest > 0 && mostExpensive > 0
      ? roundUsd(mostExpensive / cheapest, 2)
      : 1;

  return {
    durationHours: options.durationHours,
    evaluatedCount: offers.length,
    eligibleCount: ranked.length,
    holderTier,
    settlementAsset,
    effectiveDeskFeeBps: feeSpec.effectiveFeeBps,
    cheapestTotalUsd: cheapest,
    mostExpensiveTotalUsd: mostExpensive,
    spreadMultiplier,
    ranked,
  };
}
