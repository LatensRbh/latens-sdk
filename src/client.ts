import type { AgentOffersQuery, NormalizedGpuOffer } from "./types.js";

export interface LatensClientOptions {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export class LatensReadOnlyClient {
  private readonly baseUrl: string;
  private readonly fetcher: typeof fetch;
  private readonly timeoutMs: number;

  constructor(options?: LatensClientOptions) {
    this.baseUrl = (options?.baseUrl ?? "https://latens.trade").replace(/\/+$/, "");
    this.fetcher = options?.fetchImpl ?? fetch;
    this.timeoutMs = options?.timeoutMs ?? 15_000;
  }

  async listOffers(query: AgentOffersQuery = {}): Promise<{
    count: number;
    offers: NormalizedGpuOffer[];
  }> {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null) {
        params.set(key, String(value));
      }
    }
    const qs = params.toString();
    const path = `/api/v1/agent/offers${qs ? `?${qs}` : ""}`;
    return this.getJson(path);
  }

  async listModels(): Promise<{
    count: number;
    models: Array<{
      gpu_model: string;
      manufacturer: string;
      offer_count: number;
      min_hourly_usd: number;
      median_hourly_usd: number;
      vram_per_gpu_gb: number;
      providers: string[];
    }>;
  }> {
    return this.getJson("/api/v1/agent/models");
  }

  async getProviderStatus(): Promise<{
    summary: {
      totalOffers: number;
      connectedProviders: number;
      totalProviders: number;
      lastSyncedAt: string | null;
    };
    providers: Array<{
      provider: string;
      status: string;
      offer_count: number;
    }>;
  }> {
    return this.getJson("/api/v1/agent/status");
  }

  private async getJson<T>(pathname: string): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const res = await this.fetcher(`${this.baseUrl}${pathname}`, {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new Error(`LATENS API HTTP ${res.status} on ${pathname}`);
      }
      return (await res.json()) as T;
    } finally {
      clearTimeout(timer);
    }
  }
}
