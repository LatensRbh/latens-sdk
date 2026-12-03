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
export type AgentOffersSort = "price_asc" | "price_desc" | "vram_desc";
export type PriceHistoryWindow = "24h" | "7d" | "30d";
export type PriceHistoryInterval = "15m" | "1h" | "1d";
export interface GpuPriceHistoryQuery {
    model: string;
    window?: PriceHistoryWindow;
    interval?: PriceHistoryInterval;
    category?: ProductCategory | "all";
}
export interface PriceHistoryPoint {
    t: string;
    min: number;
    median: number;
    max: number;
    offers: number;
    providers: number;
}
export interface GpuPriceHistoryResponse {
    object: "gpu_price_history";
    read_only: boolean;
    model: string;
    matched_models?: string[];
    window: PriceHistoryWindow;
    interval: PriceHistoryInterval;
    category: string;
    first_recorded_at: string | null;
    coverage_hours: number;
    points: PriceHistoryPoint[];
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
    sort?: AgentOffersSort;
    offset?: number;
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
export type LlmQuantization = "fp32" | "fp16" | "bf16" | "fp8" | "int8" | "q8_0" | "q4_k_m" | "int4";
export type LlmWorkloadMode = "inference" | "lora_finetune" | "full_finetune";
export interface LlmSizingInput {
    parameterCountBillions: number;
    quantization?: LlmQuantization;
    mode?: LlmWorkloadMode;
    contextLength?: number;
    batchSize?: number;
    kvCacheQuantization?: "fp16" | "fp8" | "int8";
    headroomPct?: number;
}
export interface LlmSizingRecommendation {
    gpuModel: string;
    gpuCount: number;
    vramPerGpuGb: number;
    totalVramGb: number;
    estimatedUtilizationPct: number;
    notes: string;
}
export interface LlmSizingResult {
    parameterCountBillions: number;
    quantization: LlmQuantization;
    mode: LlmWorkloadMode;
    contextLength: number;
    batchSize: number;
    kvCacheQuantization: "fp16" | "fp8" | "int8";
    weightsGb: number;
    kvCacheGb: number;
    trainingOverheadGb: number;
    runtimeOverheadGb: number;
    minimumVramGb: number;
    recommendedVramGb: number;
    recommendedConfigs: LlmSizingRecommendation[];
}
export interface OfferTcoComparisonOptions {
    durationHours: number;
    minTotalVramGb?: number;
    storageGb?: number;
    egressGb?: number;
    defaultStorageCostPerGbMonthUsd?: number;
    defaultEgressCostPerGbUsd?: number;
    availableOnly?: boolean;
    confirmedOnly?: boolean;
    holderTier?: HolderTierId;
    settlementAsset?: SettlementAsset;
}
export interface RankedGpuOfferTco {
    offerId: string;
    provider: ProviderId;
    gpuModel: string;
    gpuCount: number;
    totalVramGb: number;
    region: string;
    pricePrecision: PricePrecision;
    productCategory: ProductCategory;
    hourlyPriceUsd: number;
    pricePerGpuUsd: number;
    breakdown: ComputeCostBreakdown;
    deskFeeBps: number;
    estimatedDeskFeeUsd: number;
    totalWithDeskFeeUsd: number;
    savingsVsMostExpensiveUsd: number;
    sourceUrl: string;
}
export interface OfferTcoComparisonResult {
    durationHours: number;
    evaluatedCount: number;
    eligibleCount: number;
    holderTier: HolderTierId;
    settlementAsset: SettlementAsset;
    effectiveDeskFeeBps: number;
    cheapestTotalUsd: number;
    mostExpensiveTotalUsd: number;
    spreadMultiplier: number;
    ranked: RankedGpuOfferTco[];
}
export interface X402QuoteRequestInput {
    walletAddress?: string;
    offerId?: string;
    gpuModel?: string;
    gpuCount?: number;
    minVramGb?: number;
    durationHours?: number;
    diskGb?: number;
    dockerImage?: string;
    runtype?: "ssh_direct" | "ssh" | "jupyter_direct";
    paymentAsset?: "LTNS" | "USDG" | "ETH";
    sshPublicKey: string;
    maxSpendUsd?: number;
}
export interface X402QuoteChallenge {
    object: "x402_payment_required";
    x402Version: number;
    error: string;
    message: string;
    quote: {
        id: string;
        rentalCode: string;
        offerId: string;
        gpuModel: string;
        gpuCount: number;
        vramPerGpuGb: number;
        region: string;
        durationHours: number;
        diskGb: number;
        dockerImage: string;
        hourlyPriceUsd: number;
        platformFeeBps: number;
        totalUsd: number;
        holderTier: HolderTierId;
        paymentAsset: "LTNS" | "USDG" | "ETH";
        paymentAmountRaw: string;
        paymentAmountFormatted: string;
        treasuryWallet: string;
        escrowContract: string | null;
        escrowLeaseId: string;
        quoteExpiresAt: string;
    };
    accepts: Array<Record<string, unknown>>;
}
export interface X402ExecutionReceipt {
    object: "x402_execution_receipt";
    settled: boolean;
    rental: Record<string, unknown>;
    credentials: {
        rentalAccessToken: string;
        pollEndpoint: string;
        authorizationHeader: string;
    };
}
