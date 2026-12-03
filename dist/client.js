import { estimateLlmVramRequirements, rankOffersByTco } from "./sizing.js";
import { isValidEvmAddress } from "./standing.js";
export class LatensReadOnlyClient {
    baseUrl;
    walletAddress;
    fetcher;
    timeoutMs;
    constructor(options) {
        this.baseUrl = (options?.baseUrl ?? "https://latens.trade").replace(/\/+$/, "");
        const candidate = options?.walletAddress?.trim() ?? "";
        this.walletAddress = isValidEvmAddress(candidate) ? candidate : null;
        this.fetcher = options?.fetchImpl ?? fetch;
        this.timeoutMs = options?.timeoutMs ?? 15_000;
    }
    async listOffers(query = {}) {
        const params = new URLSearchParams();
        const resolvedModel = query.model ?? query.gpu_model;
        const resolvedMaxPrice = query.max_price_per_gpu_usd ?? query.max_hourly_usd;
        if (resolvedModel)
            params.set("model", resolvedModel);
        if (query.provider)
            params.set("provider", query.provider);
        if (query.category)
            params.set("category", query.category);
        if (query.min_vram_gb !== undefined)
            params.set("min_vram_gb", String(query.min_vram_gb));
        if (resolvedMaxPrice !== undefined) {
            params.set("max_price_per_gpu_usd", String(resolvedMaxPrice));
        }
        if (query.gpu_count !== undefined)
            params.set("gpu_count", String(query.gpu_count));
        if (query.region)
            params.set("region", query.region);
        if (query.available_only !== undefined) {
            params.set("available_only", query.available_only ? "true" : "false");
        }
        if (query.sort)
            params.set("sort", query.sort);
        if (query.offset !== undefined)
            params.set("offset", String(query.offset));
        if (query.limit !== undefined)
            params.set("limit", String(query.limit));
        const qs = params.toString();
        const raw = await this.requestJson(`/api/v1/agent/offers${qs ? `?${qs}` : ""}`);
        const list = raw.data ?? raw.offers ?? [];
        const offset = raw.offset ?? query.offset ?? 0;
        const limit = raw.limit ?? query.limit ?? 50;
        const total = raw.total ?? list.length;
        const nextOffset = raw.next_offset !== undefined
            ? raw.next_offset
            : offset + list.length < total
                ? offset + list.length
                : null;
        return {
            count: raw.count ?? list.length,
            total,
            offset,
            limit,
            sort: raw.sort ?? query.sort ?? "price_asc",
            next_offset: nextOffset,
            offers: list,
            data: list,
            last_synced_at: raw.last_synced_at,
        };
    }
    async listModels() {
        const raw = await this.requestJson("/api/v1/agent/models");
        const models = raw.data ?? raw.models ?? [];
        return { count: raw.count ?? models.length, models };
    }
    async getPriceHistory(query) {
        const model = query.model?.trim() ?? "";
        if (!model) {
            throw new TypeError("model is required for getPriceHistory()");
        }
        const params = new URLSearchParams();
        params.set("model", model);
        if (query.window)
            params.set("window", query.window);
        if (query.interval)
            params.set("interval", query.interval);
        if (query.category)
            params.set("category", query.category);
        return this.requestJson(`/api/v1/agent/models/history?${params.toString()}`);
    }
    async calculateCost(input) {
        return this.requestJson("/api/v1/agent/calculate", {
            method: "POST",
            body: input,
        });
    }
    async getProviderStatus() {
        return this.requestJson("/api/v1/agent/status");
    }
    async getTokenStanding(address, options) {
        const target = (address ?? this.walletAddress ?? "").trim();
        const params = new URLSearchParams();
        if (target) {
            if (!isValidEvmAddress(target)) {
                throw new TypeError("Invalid 42-character EVM wallet address.");
            }
            params.set("address", target);
        }
        if (options?.refresh) {
            params.set("refresh", "1");
        }
        const qs = params.toString();
        return this.requestJson(`/api/token/standing${qs ? `?${qs}` : ""}`);
    }
    async compareLiveOffersForWorkload(params) {
        const sizing = estimateLlmVramRequirements(params.workload);
        const { offers } = await this.listOffers({
            available_only: params.comparison.availableOnly ?? true,
            limit: params.query?.limit ?? 100,
            ...params.query,
        });
        const comparison = rankOffersByTco(offers, {
            ...params.comparison,
            minTotalVramGb: params.comparison.minTotalVramGb ?? sizing.recommendedVramGb,
        });
        return { sizing, comparison };
    }
    async requestJson(pathname, init) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), this.timeoutMs);
        try {
            const headers = {
                Accept: "application/json",
                ...(init?.headers ?? {}),
            };
            if (this.walletAddress && !headers["X-Latens-Wallet"]) {
                headers["X-Latens-Wallet"] = this.walletAddress;
            }
            if (init?.body !== undefined) {
                headers["Content-Type"] = "application/json";
            }
            const res = await this.fetcher(`${this.baseUrl}${pathname}`, {
                method: init?.method ?? "GET",
                headers,
                body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
                signal: controller.signal,
            });
            if (!res.ok && !(init?.allowStatuses ?? []).includes(res.status)) {
                throw new Error(`LATENS API HTTP ${res.status} on ${pathname}`);
            }
            return (await res.json());
        }
        finally {
            clearTimeout(timer);
        }
    }
    async requestX402Quote(input) {
        return this.requestJson("/api/v1/agent/execute", {
            method: "POST",
            body: {
                walletAddress: input.walletAddress ?? this.walletAddress ?? undefined,
                ...input,
            },
            allowStatuses: [402],
        });
    }
    async settleX402Execution(params) {
        const encoded = Buffer.from(JSON.stringify({
            quoteId: params.quoteId,
            txHash: params.txHash,
            payer: params.payer ?? this.walletAddress ?? undefined,
        }), "utf8").toString("base64");
        return this.requestJson("/api/v1/agent/execute", {
            method: "POST",
            headers: {
                "X-Payment": encoded,
                ...(params.payer ? { "X-Latens-Wallet": params.payer } : {}),
            },
            body: {},
        });
    }
    async getAgentRentalStatus(rentalId, rentalAccessToken) {
        return this.requestJson(`/api/v1/agent/rentals/${encodeURIComponent(rentalId)}`, {
            method: "GET",
            headers: {
                Authorization: `Bearer ${rentalAccessToken.replace(/^Bearer\s+/i, "")}`,
            },
        });
    }
    async terminateAgentRental(rentalId, rentalAccessToken) {
        return this.requestJson(`/api/v1/agent/rentals/${encodeURIComponent(rentalId)}`, {
            method: "DELETE",
            headers: {
                Authorization: `Bearer ${rentalAccessToken.replace(/^Bearer\s+/i, "")}`,
            },
        });
    }
}
export const LatensAgentClient = LatensReadOnlyClient;
