# `@latens/sdk`

TypeScript SDK, GPU hardware taxonomy normalizer, 15-minute GPU price history client, deterministic LLM VRAM sizing estimator, multi-offer TCO ranker, and `$LTNS` on-chain utility client for the **LATENS Read-Only Agent API v1** ([https://latens.trade](https://latens.trade)).

## Capabilities

- **Read-Only Multi-Cloud Discovery with Pagination**: Query and paginate normalized GPU offers across **Vast.ai**, **Runpod**, **CUDO Compute**, **Vultr Cloud GPU**, **Akash Network**, **Lambda Cloud**, **Crusoe Cloud**, and **Scaleway** with `offset`, `limit` (up to 100), `sort` (`price_asc` default, `price_desc`, `vram_desc`), `total`, and `next_offset`.
- **Genuine Recorded GPU Price History (`getPriceHistory`)**: Fetch real 15-minute, hourly, or daily min/median/max price series from `/api/v1/agent/models/history` across `24h`, `7d`, and `30d` windows with zero backfill and zero interpolation.
- **Deterministic LLM VRAM Estimator (`estimateLlmVramRequirements`)**: Computes parameter weights, GQA-aware KV cache, LoRA or full fine-tuning optimizer overhead, CUDA headroom, and compatible multi-GPU hardware layouts for any parameter count and quantization (`fp32`, `fp16`, `bf16`, `fp8`, `int8`, `q8_0`, `q4_k_m`, `int4`).
- **Multi-Offer TCO Ranker (`rankOffersByTco` & `compareLiveOffersForWorkload`)**: Filters out unavailable or catalog-only listings, computes full TCO (hourly compute + persistent storage amortization + outbound egress), applies optional `$LTNS` Private Desk fee schedules, and reports exact savings spread across providers.
- **$LTNS Holder Standing & Throughput Scaling**: Pass `walletAddress` to attach `X-Latens-Wallet` automatically on every request (scaling rate limits from `60` up to `600` read RPM and `900` calculation RPM on Robinhood Chain `4663`), inspect live wallet standing via `getTokenStanding()`, and compute OTC Desk fee bps deterministically.
- **Strict Security Boundary**: Read-only client design with zero wallet custody, zero delegated spending, and zero access to encrypted Private Compute Desk payloads.

## Installation

Install from npm (zero runtime dependencies):

```bash
npm install @latens/sdk
```

Or install directly from GitHub:

```bash
npm install github:LatensRbh/latens-sdk
```

## Quick Start

```ts
import {
  LatensReadOnlyClient,
  estimateLlmVramRequirements,
  rankOffersByTco,
} from "@latens/sdk";

const client = new LatensReadOnlyClient({
  baseUrl: "https://latens.trade",
  walletAddress: "0xe5e702641ea86f4ae6cc3cdaed2b886f976be044",
});

// 1. Query recorded 15-minute GPU price history
const history = await client.getPriceHistory({
  model: "H100",
  window: "24h",
  interval: "15m",
});
console.log(history.first_recorded_at, history.coverage_hours, history.points);

// 2. Paginate through live offers (sorted by price_asc by default)
const page1 = await client.listOffers({
  min_vram_gb: 80,
  sort: "price_asc",
  offset: 0,
  limit: 100,
});
console.log(`Fetched ${page1.count} of ${page1.total} matching offers; next_offset=${page1.next_offset}`);

// 3. Size an LLM workload and rank live offers by full TCO
const sizing = estimateLlmVramRequirements({
  parameterCountBillions: 70,
  quantization: "bf16",
  mode: "inference",
  contextLength: 16384,
});

const ranked = rankOffersByTco(page1.offers, {
  durationHours: 72,
  minTotalVramGb: sizing.recommendedVramGb,
  storageGb: 1000,
  egressGb: 250,
  confirmedOnly: true,
  holderTier: "priority",
  settlementAsset: "LTNS",
});

console.log(sizing.recommendedVramGb, ranked.ranked[0], ranked.spreadMultiplier);

// Phase 03: HTTP 402 (x402) Autonomous GPU Execution on Robinhood Chain (4663)
const challenge = await client.requestX402Quote({
  gpuModel: "RTX 4090",
  durationHours: 2,
  paymentAsset: "LTNS",
  sshPublicKey: "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAA... agent@latens",
  maxSpendUsd: 5.0,
});
// After broadcasting challenge.quote.paymentAmountRaw on Chain 4663:
// const receipt = await client.settleX402Execution({ quoteId: challenge.quote.id, txHash });
```

## `totalOffers` vs `filteredOffers`

On `GET /api/v1/agent/status`:
- `summary.totalOffers` counts all normalized catalog offers across all 8 providers, including currently unavailable listings.
- `summary.filteredOffers` counts currently available offers (`availability_status != "unavailable"`), matching the exact total returned when paginating through `listOffers()` with default filters (`available_only: true`).

## $LTNS Tier Thresholds (`0x6c29b040f7d139c93d22f8d6e29b1528e3ca4bf9`)

| Tier | Holding | OTC Desk Fee | AI Broker (15m) | Agent Read / Calc RPM |
| :- | :- | :- | :- | :- |
| **Open Access** (`open`) | `0 $LTNS` | `1.00%` (`100 bps`) | `30` | `60` / `90` |
| **Verified Holder** (`verified`) | `100,000 $LTNS` | `0.75%` (`75 bps`) | `75` | `150` / `225` |
| **Priority Desk** (`priority`) | `1,000,000 $LTNS` | `0.50%` (`50 bps`) | `150` | `300` / `450` |
| **Institutional** (`institutional`) | `5,000,000 $LTNS` | `0.00%` (`0 bps`) | `300` | `600` / `900` |

Settling a Private Compute Desk RFQ in `$LTNS` applies an extra `15 bps` (`0.15%`) fee reduction down to a `0 bps` floor.

## Live Endpoints

- Base URL: `https://latens.trade`
- Price History Endpoint: `https://latens.trade/api/v1/agent/models/history?model=H100&window=24h`
- Utility & Wallet Inspector: `https://latens.trade/utility`
- OpenAPI 3.1 Specification: `https://latens.trade/api/v1/openapi.json`
- Changelog & Atom Feed: `https://latens.trade/changelog` · `https://latens.trade/feed.xml`
- Documentation: `https://latens.trade/docs`
- Ecosystem Chain: Robinhood Chain (`Chain ID 4663`)

## License

MIT
