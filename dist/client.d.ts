import type { AgentCalculateInput, AgentOffersQuery, AgentOffersSort, GpuPriceHistoryQuery, GpuPriceHistoryResponse, HolderTierId, LlmSizingInput, LlmSizingResult, NormalizedGpuOffer, OfferTcoComparisonOptions, OfferTcoComparisonResult, TokenStandingResponse, X402ExecutionReceipt, X402QuoteChallenge, X402QuoteRequestInput } from "./types.js";
export interface LatensClientOptions {
    baseUrl?: string;
    walletAddress?: string;
    fetchImpl?: typeof fetch;
    timeoutMs?: number;
}
export declare class LatensReadOnlyClient {
    private readonly baseUrl;
    private readonly walletAddress;
    private readonly fetcher;
    private readonly timeoutMs;
    constructor(options?: LatensClientOptions);
    listOffers(query?: AgentOffersQuery): Promise<{
        count: number;
        total: number;
        offset: number;
        limit: number;
        sort: AgentOffersSort;
        next_offset: number | null;
        offers: NormalizedGpuOffer[];
        data: NormalizedGpuOffer[];
        last_synced_at?: string | null;
    }>;
    listModels(): Promise<{
        count: number;
        models: Array<{
            gpu_model: string;
            manufacturer: string;
            available_offer_count: number;
            min_price_per_gpu_usd: number;
            median_price_per_gpu_usd: number;
            vram_per_gpu_gb: number;
            providers: string[];
        }>;
    }>;
    getPriceHistory(query: GpuPriceHistoryQuery): Promise<GpuPriceHistoryResponse>;
    calculateCost(input: AgentCalculateInput): Promise<{
        read_only: boolean;
        deterministic: boolean;
        data: Record<string, unknown>;
    }>;
    getProviderStatus(): Promise<{
        caller_holder_tier?: HolderTierId;
        ecosystem_token?: {
            ticker: string;
            contract_address: string;
            decimals: number;
            total_supply: number;
            wallet_header: string;
        };
        summary: {
            totalOffers: number;
            filteredOffers?: number;
            connectedProviders: number;
            totalProviders: number;
            lastSyncedAt: string | null;
        };
        providers: Array<{
            provider: string;
            status: string;
            offerCount?: number;
            offer_count?: number;
        }>;
    }>;
    getTokenStanding(address?: string, options?: {
        refresh?: boolean;
    }): Promise<TokenStandingResponse>;
    compareLiveOffersForWorkload(params: {
        workload: LlmSizingInput;
        comparison: OfferTcoComparisonOptions;
        query?: AgentOffersQuery;
    }): Promise<{
        sizing: LlmSizingResult;
        comparison: OfferTcoComparisonResult;
    }>;
    private requestJson;
    requestX402Quote(input: X402QuoteRequestInput): Promise<X402QuoteChallenge>;
    settleX402Execution(params: {
        quoteId: string;
        txHash: string;
        payer?: string;
    }): Promise<X402ExecutionReceipt>;
    getAgentRentalStatus(rentalId: string, rentalAccessToken: string): Promise<{
        object: string;
        rental: Record<string, unknown>;
    }>;
    terminateAgentRental(rentalId: string, rentalAccessToken: string): Promise<{
        object: string;
        rental: Record<string, unknown>;
    }>;
}
export declare const LatensAgentClient: typeof LatensReadOnlyClient;
