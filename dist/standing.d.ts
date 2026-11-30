import type { HolderTierId, LtnsTierSpec, SettlementAsset } from "./types.js";
export declare const LTNS_CHAIN_ID = 4663;
export declare const LTNS_CHAIN_NAME = "Robinhood Chain";
export declare const LTNS_CONTRACT_ADDRESS = "0x6c29b040f7d139c93d22f8d6e29b1528e3ca4bf9";
export declare const LTNS_DECIMALS = 18;
export declare const LTNS_TOTAL_SUPPLY = 1000000000;
export declare const LTNS_SETTLEMENT_REBATE_BPS = 15;
export declare const LTNS_TIERS: readonly LtnsTierSpec[];
export declare function isValidEvmAddress(address: string): boolean;
export declare function resolveHolderTier(balanceTokens: number): {
    tier: LtnsTierSpec;
    nextTier: LtnsTierSpec | null;
    tokensToNextTier: number;
};
export declare function calculateEffectiveDeskFeeBps(tierId: HolderTierId, settlementAsset?: SettlementAsset): {
    baseTierFeeBps: number;
    settlementExtraRebateBps: number;
    effectiveFeeBps: number;
    effectiveFeePct: number;
};
