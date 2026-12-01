import type { LlmSizingInput, LlmSizingResult, NormalizedGpuOffer, OfferTcoComparisonOptions, OfferTcoComparisonResult } from "./types.js";
/**
 * Deterministically estimate GPU VRAM requirements for LLM inference,
 * LoRA/QLoRA fine-tuning, or full-parameter fine-tuning, and return
 * compatible multi-GPU hardware layouts.
 */
export declare function estimateLlmVramRequirements(input: LlmSizingInput): LlmSizingResult;
/**
 * Deterministically rank normalized GPU offers by total cost of ownership
 * (compute + persistent storage + outbound egress), with optional $LTNS
 * Private Compute Desk fee estimation.
 */
export declare function rankOffersByTco(offers: readonly NormalizedGpuOffer[], options: OfferTcoComparisonOptions): OfferTcoComparisonResult;
