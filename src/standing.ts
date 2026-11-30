import type {
  HolderTierId,
  LtnsTierSpec,
  SettlementAsset,
} from "./types.js";

export const LTNS_CHAIN_ID = 4663;
export const LTNS_CHAIN_NAME = "Robinhood Chain";
export const LTNS_CONTRACT_ADDRESS =
  "0x6c29b040f7d139c93d22f8d6e29b1528e3ca4bf9";
export const LTNS_DECIMALS = 18;
export const LTNS_TOTAL_SUPPLY = 1_000_000_000;
export const LTNS_SETTLEMENT_REBATE_BPS = 15;

export const LTNS_TIERS: readonly LtnsTierSpec[] = [
  {
    id: "open",
    code: "TIER 00",
    label: "Open Access",
    shortLabel: "OPEN",
    minTokens: 0,
    supplySharePct: "0.00%",
    deskQueueLabel: "Standard Queue",
    deskPriorityRank: 0,
    deskFeeBps: 100,
    feeRebatePct: 0,
    brokerLimit15m: 30,
    agentReadRpm: 60,
    agentCalculateRpm: 90,
  },
  {
    id: "verified",
    code: "TIER 01",
    label: "Verified Holder",
    shortLabel: "VERIFIED",
    minTokens: 100_000,
    supplySharePct: "0.01%",
    deskQueueLabel: "Priority Batch",
    deskPriorityRank: 1,
    deskFeeBps: 75,
    feeRebatePct: 25,
    brokerLimit15m: 75,
    agentReadRpm: 150,
    agentCalculateRpm: 225,
  },
  {
    id: "priority",
    code: "TIER 02",
    label: "Priority Desk",
    shortLabel: "PRIORITY",
    minTokens: 1_000_000,
    supplySharePct: "0.10%",
    deskQueueLabel: "Dedicated Sourcing",
    deskPriorityRank: 2,
    deskFeeBps: 50,
    feeRebatePct: 50,
    brokerLimit15m: 150,
    agentReadRpm: 300,
    agentCalculateRpm: 450,
  },
  {
    id: "institutional",
    code: "TIER 03",
    label: "Institutional Clearing",
    shortLabel: "INSTITUTIONAL",
    minTokens: 5_000_000,
    supplySharePct: "0.50%",
    deskQueueLabel: "Direct Allocation",
    deskPriorityRank: 3,
    deskFeeBps: 0,
    feeRebatePct: 100,
    brokerLimit15m: 300,
    agentReadRpm: 600,
    agentCalculateRpm: 900,
  },
] as const;

export function isValidEvmAddress(address: string): boolean {
  return /^0x[a-fA-F0-9]{40}$/.test(address.trim());
}

export function resolveHolderTier(balanceTokens: number): {
  tier: LtnsTierSpec;
  nextTier: LtnsTierSpec | null;
  tokensToNextTier: number;
} {
  const safe = Number.isFinite(balanceTokens) ? Math.max(0, balanceTokens) : 0;
  let activeIndex = 0;
  for (let i = LTNS_TIERS.length - 1; i >= 0; i--) {
    const candidate = LTNS_TIERS[i];
    if (candidate && safe >= candidate.minTokens) {
      activeIndex = i;
      break;
    }
  }
  const tier = LTNS_TIERS[activeIndex] ?? LTNS_TIERS[0]!;
  const nextTier = LTNS_TIERS[activeIndex + 1] ?? null;
  const tokensToNextTier = nextTier
    ? Math.max(0, Math.ceil(nextTier.minTokens - safe))
    : 0;

  return { tier, nextTier, tokensToNextTier };
}

export function calculateEffectiveDeskFeeBps(
  tierId: HolderTierId,
  settlementAsset: SettlementAsset = "USDG"
): {
  baseTierFeeBps: number;
  settlementExtraRebateBps: number;
  effectiveFeeBps: number;
  effectiveFeePct: number;
} {
  const tier =
    LTNS_TIERS.find((item) => item.id === tierId) ?? LTNS_TIERS[0]!;
  const extraRebate =
    settlementAsset === "LTNS" ? LTNS_SETTLEMENT_REBATE_BPS : 0;
  const effectiveFeeBps = Math.max(0, tier.deskFeeBps - extraRebate);

  return {
    baseTierFeeBps: tier.deskFeeBps,
    settlementExtraRebateBps: extraRebate,
    effectiveFeeBps,
    effectiveFeePct: Number((effectiveFeeBps / 100).toFixed(2)),
  };
}
