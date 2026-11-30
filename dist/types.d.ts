export type ProviderId = "vast" | "runpod" | "cudo" | "vultr" | "akash" | "lambda" | "crusoe" | "scaleway";
export type PricePrecision = "confirmed_offer" | "catalog_starting";
export type ProductCategory = "dedicated_instance" | "secure_pod" | "community_pod" | "cloud_vm" | "bare_metal" | "decentralized_lease" | "interruptible_spot";
export type HolderTierId = "open" | "verified" | "priority" | "institutional";
export type SettlementAsset = "USDG" | "LTNS" | "ETH" | "USD";
export interface LtnsTierSpec {
    id: HolderTierId;
    code: string;
    label: string;
    shortLabel: string;
    minTokens: number;
    supplySharePct: string;
    deskQueueLabel: string;
    deskPriorityRank: number;
    deskFeeBps: number;
    feeRebatePct: number;
    brokerLimit15m: number;
    agentReadRpm: number;
    agentCalculateRpm: number;
}
export interface WalletTokenStanding {
    walletAddress: string;
    tokenAddress: string;
    ticker: string;
    chainId: number;
    balanceWei: string;
    balanceTokens: number;
    balanceFormatted: string;
    tier: LtnsTierSpec;
    nextTier: LtnsTierSpec | null;
    tokensToNextTier: number;
    progressToNextPct: number;
    source: "onchain_rpc" | "cache" | "fallback";
    checkedAt: string;
    buyUrl: string;
    explorerUrl: string;
}
export interface TokenStandingResponse {
    token: {
        ticker: string;
        contractAddress: string;
        chainId: number;
        chainName: string;
        decimals: number;
        totalSupply: number;
        settlementExtraRebateBps: number;
        buyUrl: string;
        explorerUrl: string;
    };
    tiers: LtnsTierSpec[];
    standing: WalletTokenStanding | null;
}
export interface NormalizedGpuOffer {
    id: string;
    provider: ProviderId;
    provider_offer_id: string;
    gpu_model: string;
    gpu_raw_name: string;
    manufacturer: "NVIDIA" | "AMD" | "Intel" | "Other";
    gpu_count: number;
    vram_per_gpu_gb: number;
    total_vram_gb: number;
    hourly_price_usd: number;
    price_per_gpu_usd: number;
    currency: "USD";
    price_precision: PricePrecision;
    product_category: ProductCategory;
    region: string;
    country_code: string | null;
    availability_status: "available" | "limited" | "unavailable";
    reliability_score: number | null;
    storage_cost_per_gb_month_usd: number | null;
    egress_cost_per_gb_usd: number | null;
    cpu_cores: number | null;
    system_ram_gb: number | null;
    disk_space_gb: number | null;
    cuda_version: string | null;
    source_url: string;
    fetched_at: string;
    is_stale: boolean;
}
export interface AgentOffersQuery {
    model?: string;
    gpu_model?: string;
    provider?: ProviderId | "all";
    category?: ProductCategory | "all" | "all_dedicated";
    min_vram_gb?: number;
    max_price_per_gpu_usd?: number;
    max_hourly_usd?: number;
    gpu_count?: number;
    region?: string;
    available_only?: boolean;
    limit?: number;
}
export interface AgentCalculateInput {
    offer_id?: string;
    gpu_model?: string;
    gpu_count?: number;
    duration_hours: number;
    hourly_price_per_gpu_usd?: number;
    storage_gb?: number;
    storage_cost_per_gb_month_usd?: number;
    egress_gb?: number;
    egress_cost_per_gb_usd?: number;
    additional_flat_fees_usd?: number;
}
export interface ComputeCostInput {
    hourlyRatePerInstanceUsd: number;
    instanceCount?: number;
    durationHours: number;
    storageGb?: number;
    storageCostPerGbMonthUsd?: number;
    egressGb?: number;
    egressCostPerGbUsd?: number;
}
export interface ComputeCostBreakdown {
    computeSubtotalUsd: number;
    storageSubtotalUsd: number;
    egressSubtotalUsd: number;
    totalEstimatedUsd: number;
    effectiveHourlyUsd: number;
    currency: "USD";
}
