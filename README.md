# `@latens/sdk`

TypeScript SDK, GPU hardware taxonomy normalizer, and deterministic rental cost calculator for the **LATENS Read-Only Agent API v1** ([https://latens.trade](https://latens.trade)).

## Capabilities

- **Read-Only Multi-Cloud Discovery**: Query normalized GPU offers across **Vast.ai**, **Runpod**, **CUDO Compute**, **Vultr Cloud GPU**, **Akash Network**, **Lambda Cloud**, **Crusoe Cloud**, and **Scaleway**.
- **Explicit Category & Precision Separation**: Preserves `confirmed_offer` vs `catalog_starting` pricing precision alongside explicit product categories (`dedicated_instance`, `secure_pod`, `community_pod`, `cloud_vm`, `bare_metal`, `decentralized_lease`, `interruptible_spot`).
- **Deterministic Rental Cost Calculator**: Exact total cost of ownership (`TCO`) computation combining hourly GPU compute, persistent block storage amortization, and outbound network egress.
- **Strict Security Boundary**: Read-only client design with zero wallet custody, zero delegated spending, and zero access to encrypted Private Compute Desk payloads.

## Quick Start

```ts
import {
  LatensReadOnlyClient,
  calculateDeterministicComputeCost,
} from "@latens/sdk";

const client = new LatensReadOnlyClient({
  baseUrl: "https://latens.trade",
});

const { offers } = await client.listOffers({
  gpu_model: "H100 SXM",
  min_vram_gb: 80,
  limit: 5,
});

if (offers[0]) {
  const quote = calculateDeterministicComputeCost({
    hourlyRatePerInstanceUsd: offers[0].hourly_price_usd,
    instanceCount: 1,
    durationHours: 48,
    storageGb: 500,
    storageCostPerGbMonthUsd: offers[0].storage_cost_per_gb_month_usd ?? 0.1,
  });

  console.log(offers[0].provider, quote.totalEstimatedUsd);
}
```

## Live Endpoints

- Base URL: `https://latens.trade`
- OpenAPI 3.1 Specification: `https://latens.trade/api/v1/openapi.json`
- Documentation: `https://latens.trade/docs`
- Ecosystem Chain: Robinhood Chain (`Chain ID 4663`)

## License

MIT
