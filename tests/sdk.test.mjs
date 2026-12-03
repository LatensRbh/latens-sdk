import assert from "node:assert/strict";
import test from "node:test";
import {
  LTNS_CONTRACT_ADDRESS,
  LatensReadOnlyClient,
  calculateDeterministicComputeCost,
  calculateEffectiveDeskFeeBps,
  estimateLlmVramRequirements,
  normalizeGpuModelName,
  rankOffersByTco,
  resolveHolderTier,
} from "../dist/index.js";

test("GPU hardware normalizer maps heterogeneous vendor labels to canonical taxonomy", () => {
  assert.equal(normalizeGpuModelName("NVIDIA_H100_80GB_HBM3_SXM5"), "H100 SXM");
  assert.equal(normalizeGpuModelName("NVIDIA H100 PCIe"), "H100 PCIe");
  assert.equal(normalizeGpuModelName("AMD Instinct MI300X"), "MI300X");
  assert.equal(normalizeGpuModelName("NVIDIA GeForce RTX 4090"), "RTX 4090");
});

test("Deterministic rental calculator computes exact compute, storage, and egress subtotals", () => {
  const quote = calculateDeterministicComputeCost({
    hourlyRatePerInstanceUsd: 2.49,
    instanceCount: 2,
    durationHours: 24,
    storageGb: 730,
    storageCostPerGbMonthUsd: 0.1,
    egressGb: 50,
    egressCostPerGbUsd: 0.05,
  });
  assert.equal(quote.computeSubtotalUsd, 119.52);
  assert.equal(quote.storageSubtotalUsd, 2.4);
  assert.equal(quote.egressSubtotalUsd, 2.5);
  assert.equal(quote.totalEstimatedUsd, 124.42);
});

test("$LTNS tier resolution and desk settlement rebate match Robinhood Chain production rules", () => {
  assert.equal(LTNS_CONTRACT_ADDRESS, "0x6c29b040f7d139c93d22f8d6e29b1528e3ca4bf9");
  assert.equal(resolveHolderTier(0).tier.id, "open");
  assert.equal(resolveHolderTier(100_000).tier.id, "verified");
  assert.equal(resolveHolderTier(1_250_000).tier.id, "priority");
  assert.equal(resolveHolderTier(5_000_000).tier.agentReadRpm, 600);

  const priorityLtns = calculateEffectiveDeskFeeBps("priority", "LTNS");
  assert.equal(priorityLtns.effectiveFeeBps, 35);

  const institutionalLtns = calculateEffectiveDeskFeeBps("institutional", "LTNS");
  assert.equal(institutionalLtns.effectiveFeeBps, 0);
});

test("LLM VRAM estimator computes weights, KV cache, training overhead, and valid GPU layouts", () => {
  const q4Small = estimateLlmVramRequirements({
    parameterCountBillions: 8,
    quantization: "q4_k_m",
    mode: "inference",
    contextLength: 8192,
  });
  assert.ok(q4Small.recommendedVramGb < 24);
  assert.ok(
    q4Small.recommendedConfigs.some((c) => c.gpuModel === "RTX 3090" && c.gpuCount === 1)
  );

  const bf16SeventyB = estimateLlmVramRequirements({
    parameterCountBillions: 70,
    quantization: "bf16",
    mode: "inference",
    contextLength: 16384,
  });
  assert.ok(bf16SeventyB.recommendedVramGb > 140);
  assert.ok(bf16SeventyB.recommendedVramGb < 220);
  assert.ok(
    bf16SeventyB.recommendedConfigs.some((c) => c.gpuModel === "H100 SXM" && c.gpuCount >= 2)
  );

  const fullTrain7B = estimateLlmVramRequirements({
    parameterCountBillions: 7,
    quantization: "bf16",
    mode: "full_finetune",
  });
  assert.ok(fullTrain7B.trainingOverheadGb > fullTrain7B.weightsGb);
});

test("Multi-offer TCO ranker filters unavailable offers, includes storage/egress, and computes spread", () => {
  const sampleOffers = [
    {
      id: "vast:1",
      provider: "vast",
      provider_offer_id: "1",
      gpu_model: "A100 PCIe",
      gpu_raw_name: "A100 PCIe",
      manufacturer: "NVIDIA",
      gpu_count: 1,
      vram_per_gpu_gb: 80,
      total_vram_gb: 80,
      hourly_price_usd: 0.93,
      price_per_gpu_usd: 0.93,
      currency: "USD",
      price_precision: "confirmed_offer",
      product_category: "dedicated_instance",
      region: "Bulgaria, BG",
      country_code: "BG",
      availability_status: "available",
      reliability_score: 0.99,
      storage_cost_per_gb_month_usd: 0.2,
      egress_cost_per_gb_usd: 0.004,
      cpu_cores: 32,
      system_ram_gb: 128,
      disk_space_gb: 500,
      cuda_version: "12.8",
      source_url: "https://cloud.vast.ai",
      fetched_at: "2026-12-01T00:00:00Z",
      is_stale: false,
    },
    {
      id: "vultr:2",
      provider: "vultr",
      provider_offer_id: "2",
      gpu_model: "A100 PCIe",
      gpu_raw_name: "A100 PCIe",
      manufacturer: "NVIDIA",
      gpu_count: 1,
      vram_per_gpu_gb: 80,
      total_vram_gb: 80,
      hourly_price_usd: 2.6,
      price_per_gpu_usd: 2.6,
      currency: "USD",
      price_precision: "confirmed_offer",
      product_category: "cloud_vm",
      region: "US, Newark, NJ",
      country_code: "US",
      availability_status: "available",
      reliability_score: null,
      storage_cost_per_gb_month_usd: 0.1,
      egress_cost_per_gb_usd: 0.01,
      cpu_cores: 16,
      system_ram_gb: 120,
      disk_space_gb: 500,
      cuda_version: "12.4",
      source_url: "https://vultr.com",
      fetched_at: "2026-12-01T00:00:00Z",
      is_stale: false,
    },
    {
      id: "lambda:unavailable",
      provider: "lambda",
      provider_offer_id: "3",
      gpu_model: "H100 SXM",
      gpu_raw_name: "H100 SXM",
      manufacturer: "NVIDIA",
      gpu_count: 8,
      vram_per_gpu_gb: 80,
      total_vram_gb: 640,
      hourly_price_usd: 31.92,
      price_per_gpu_usd: 3.99,
      currency: "USD",
      price_precision: "catalog_starting",
      product_category: "cloud_vm",
      region: "IN, Mumbai",
      country_code: "IN",
      availability_status: "unavailable",
      reliability_score: null,
      storage_cost_per_gb_month_usd: null,
      egress_cost_per_gb_usd: null,
      cpu_cores: 208,
      system_ram_gb: 1800,
      disk_space_gb: 24780,
      cuda_version: "12.4",
      source_url: "https://cloud.lambda.com",
      fetched_at: "2026-12-01T00:00:00Z",
      is_stale: false,
    },
  ];

  const comparison = rankOffersByTco(sampleOffers, {
    durationHours: 100,
    minTotalVramGb: 80,
    storageGb: 730,
    egressGb: 100,
    confirmedOnly: true,
    holderTier: "priority",
    settlementAsset: "LTNS",
  });

  assert.equal(comparison.eligibleCount, 2);
  assert.equal(comparison.ranked[0].offerId, "vast:1");
  assert.equal(comparison.effectiveDeskFeeBps, 35);
  assert.ok(comparison.spreadMultiplier > 2);
  assert.ok(comparison.ranked[0].savingsVsMostExpensiveUsd > 140);
});

test("LatensReadOnlyClient attaches X-Latens-Wallet, maps query params, and compares workloads", async () => {
  let capturedUrl = "";
  let capturedWallet = "";
  const wallet = "0xe5e702641ea86f4ae6cc3cdaed2b886f976be044";

  const client = new LatensReadOnlyClient({
    baseUrl: "https://latens.trade",
    walletAddress: wallet,
    fetchImpl: async (input, init) => {
      capturedUrl = String(input);
      const headers = init?.headers;
      if (headers && typeof headers === "object" && !Array.isArray(headers)) {
        capturedWallet = Reflect.get(headers, "X-Latens-Wallet") || "";
      }
      return new Response(JSON.stringify({ count: 0, data: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });

  await client.listOffers({
    gpu_model: "H100 SXM",
    max_hourly_usd: 3.5,
    sort: "price_asc",
    offset: 10,
    limit: 10,
  });
  assert.equal(capturedWallet, wallet);
  assert.ok(capturedUrl.includes("model=H100+SXM"));
  assert.ok(capturedUrl.includes("max_price_per_gpu_usd=3.5"));
  assert.ok(capturedUrl.includes("sort=price_asc"));
  assert.ok(capturedUrl.includes("offset=10"));

  const plan = await client.compareLiveOffersForWorkload({
    workload: { parameterCountBillions: 14, quantization: "q4_k_m", mode: "inference" },
    comparison: { durationHours: 24, storageGb: 200 },
  });
  assert.ok(plan.sizing.recommendedVramGb > 10);
  assert.equal(plan.comparison.durationHours, 24);
});

test("LatensReadOnlyClient.getPriceHistory queries /api/v1/agent/models/history with window and interval", async () => {
  let requestedUrl = "";
  const client = new LatensReadOnlyClient({
    baseUrl: "https://latens.trade",
    fetchImpl: async (input) => {
      requestedUrl = String(input);
      return new Response(
        JSON.stringify({
          object: "gpu_price_history",
          read_only: true,
          model: "H100",
          window: "7d",
          interval: "1h",
          category: "all",
          first_recorded_at: "2026-12-01T21:15:00Z",
          coverage_hours: 1,
          points: [
            {
              t: "2026-12-01T21:00:00Z",
              min: 1.7344,
              median: 2.39,
              max: 3.29,
              offers: 13,
              providers: 4,
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    },
  });

  const history = await client.getPriceHistory({
    model: "H100",
    window: "7d",
    interval: "1h",
  });
  assert.ok(requestedUrl.includes("/api/v1/agent/models/history?"));
  assert.ok(requestedUrl.includes("model=H100"));
  assert.ok(requestedUrl.includes("window=7d"));
  assert.ok(requestedUrl.includes("interval=1h"));
  assert.equal(history.object, "gpu_price_history");
  assert.equal(history.points.length, 1);
  assert.equal(history.points[0].min, 1.7344);
});

test("LatensReadOnlyClient x402 methods handle HTTP 402 challenges and X-Payment settlement", async () => {
  let seenXPayment = "";
  const client = new LatensReadOnlyClient({
    baseUrl: "https://latens.trade",
    walletAddress: "0x4f0c00000000000000000000000000000000a444",
    fetchImpl: async (_input, init) => {
      const hdrs = init?.headers ?? {};
      if (hdrs["X-Payment"]) {
        seenXPayment = hdrs["X-Payment"];
        return new Response(
          JSON.stringify({
            object: "x402_execution_receipt",
            settled: true,
            rental: { id: "11111111-1111-4111-8111-111111111111", status: "provisioning" },
            credentials: {
              rentalAccessToken: "latens_x402_tok.sig",
              pollEndpoint: "/api/v1/agent/rentals/11111111-1111-4111-8111-111111111111",
              authorizationHeader: "Bearer latens_x402_tok.sig",
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(
        JSON.stringify({
          object: "x402_payment_required",
          x402Version: 1,
          error: "PAYMENT_REQUIRED",
          message: "Pay on Robinhood Chain 4663",
          quote: {
            id: "11111111-1111-4111-8111-111111111111",
            rentalCode: "VRN-AA11BB",
            paymentAsset: "LTNS",
            paymentAmountRaw: "15000000000000000000000",
            totalUsd: 0.62,
          },
          accepts: [{ scheme: "evm-transfer", chainId: 4663 }],
        }),
        { status: 402, headers: { "Content-Type": "application/json" } }
      );
    },
  });

  const challenge = await client.requestX402Quote({
    gpuModel: "RTX 4090",
    durationHours: 2,
    paymentAsset: "LTNS",
    sshPublicKey: "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIGx0bnNhZ2VudGtleXhhbXBsZQ== agent@latens",
    maxSpendUsd: 5,
  });
  assert.equal(challenge.object, "x402_payment_required");
  assert.equal(challenge.quote.rentalCode, "VRN-AA11BB");

  const receipt = await client.settleX402Execution({
    quoteId: challenge.quote.id,
    txHash: "0x" + "a".repeat(64),
  });
  assert.equal(receipt.settled, true);
  assert.ok(seenXPayment.length > 20);
});
