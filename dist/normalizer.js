const MODEL_PATTERNS = [
    [/\bb200\b/i, "B200"],
    [/\bgh200\b/i, "GH200"],
    [/\bh200\b/i, "H200"],
    [/\bh100\b.*\bsxm\b/i, "H100 SXM"],
    [/\bh100\b.*\bpcie\b/i, "H100 PCIe"],
    [/\bh100\b.*\bnvl\b/i, "H100 NVL"],
    [/\bh100\b/i, "H100 SXM"],
    [/\ba100\b.*\bsxm\b/i, "A100 SXM"],
    [/\ba100\b.*\bpcie\b/i, "A100 PCIe"],
    [/\ba100\b/i, "A100 SXM"],
    [/\bmi300x\b/i, "MI300X"],
    [/\bl40s\b/i, "L40S"],
    [/\bl40\b/i, "L40"],
    [/\brtx\s*6000\s*ada\b/i, "RTX 6000 Ada"],
    [/\brtx\s*a6000\b/i, "RTX A6000"],
    [/\brtx\s*5090\b/i, "RTX 5090"],
    [/\brtx\s*4090\b/i, "RTX 4090"],
    [/\brtx\s*3090\b/i, "RTX 3090"],
    [/\ba40\b/i, "A40"],
    [/\bl4\b/i, "L4"],
];
export function normalizeGpuModelName(rawName) {
    const cleaned = rawName
        .replace(/^NVIDIA[\s_-]+/i, "")
        .replace(/^AMD[\s_-]+/i, "")
        .replace(/_/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    for (const [pattern, canonical] of MODEL_PATTERNS) {
        if (pattern.test(cleaned)) {
            return canonical;
        }
    }
    return cleaned || "Unknown GPU";
}
export function roundUsd(value, decimals = 4) {
    const factor = 10 ** decimals;
    return Math.round((value + Number.EPSILON) * factor) / factor;
}
