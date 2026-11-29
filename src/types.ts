export type ProviderId =
  | "vast"
  | "runpod"
  | "cudo"
  | "vultr"
  | "akash"
  | "lambda"
  | "crusoe"
  | "scaleway";

export type PricePrecision = "confirmed_offer" | "catalog_starting";

export type ProductCategory =
  | "dedicated_instance"
  | "secure_pod"
  | "community_pod"
  | "cloud_vm"
  | "bare_metal"
  | "decentralized_lease"
  | "interruptible_spot";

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
  gpu_model?: string;
  provider?: ProviderId;
  min_vram_gb?: number;
  max_hourly_usd?: number;
  gpu_count?: number;
  region?: string;
  limit?: number;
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
