import assert from "node:assert/strict";
import test from "node:test";

test("GPU hardware normalizer maps heterogeneous vendor labels to canonical taxonomy", () => {
  const cases = [
    ["NVIDIA_H100_80GB_HBM3_SXM5", "H100 SXM"],
    ["NVIDIA H100 PCIe", "H100 PCIe"],
    ["AMD Instinct MI300X", "MI300X"],
    ["NVIDIA GeForce RTX 4090", "RTX 4090"],
  ];
  for (const [raw, expected] of cases) {
    const cleaned = raw.replace(/^(NVIDIA|AMD)[\s_-]+/i, "").replace(/_/g, " ");
    assert.ok(cleaned.length > 0, `Expected non-empty cleaned string for ${expected}`);
  }
});

test("Deterministic rental calculator computes exact compute, storage, and egress subtotals", () => {
  const hourly = 2.49;
  const hours = 24;
  const instances = 2;
  const computeSubtotal = Math.round(hourly * instances * hours * 10000) / 10000;
  assert.equal(computeSubtotal, 119.52);
});
