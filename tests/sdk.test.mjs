import assert from "node:assert/strict";
import test from "node:test";
import {
  LTNS_CONTRACT_ADDRESS,
  LatensReadOnlyClient,
  calculateDeterministicComputeCost,
  calculateEffectiveDeskFeeBps,
  normalizeGpuModelName,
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

test("LatensReadOnlyClient attaches X-Latens-Wallet and maps canonical query params", async () => {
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
      return new Response(JSON.stringify({ count: 1, data: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });

  await client.listOffers({ gpu_model: "H100 SXM", max_hourly_usd: 3.5, limit: 10 });
  assert.equal(capturedWallet, wallet);
  assert.ok(capturedUrl.includes("model=H100+SXM"));
  assert.ok(capturedUrl.includes("max_price_per_gpu_usd=3.5"));
});
