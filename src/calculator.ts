import type { ComputeCostBreakdown, ComputeCostInput } from "./types.js";
import { roundUsd } from "./normalizer.js";

const HOURS_PER_MONTH = 730;

export function calculateDeterministicComputeCost(
  input: ComputeCostInput
): ComputeCostBreakdown {
  if (input.hourlyRatePerInstanceUsd < 0) {
    throw new RangeError("hourlyRatePerInstanceUsd must be non-negative.");
  }
  if (input.durationHours <= 0) {
    throw new RangeError("durationHours must be greater than zero.");
  }

  const instances = input.instanceCount ?? 1;
  if (!Number.isInteger(instances) || instances < 1) {
    throw new RangeError("instanceCount must be a positive integer.");
  }

  const computeSubtotal =
    input.hourlyRatePerInstanceUsd * instances * input.durationHours;

  const storageGb = Math.max(0, input.storageGb ?? 0);
  const storageMonthlyRate = Math.max(0, input.storageCostPerGbMonthUsd ?? 0);
  const storageSubtotal =
    storageGb * (storageMonthlyRate / HOURS_PER_MONTH) * input.durationHours;

  const egressGb = Math.max(0, input.egressGb ?? 0);
  const egressRate = Math.max(0, input.egressCostPerGbUsd ?? 0);
  const egressSubtotal = egressGb * egressRate;

  const total = computeSubtotal + storageSubtotal + egressSubtotal;

  return {
    computeSubtotalUsd: roundUsd(computeSubtotal, 4),
    storageSubtotalUsd: roundUsd(storageSubtotal, 4),
    egressSubtotalUsd: roundUsd(egressSubtotal, 4),
    totalEstimatedUsd: roundUsd(total, 4),
    effectiveHourlyUsd: roundUsd(total / input.durationHours, 4),
    currency: "USD",
  };
}
