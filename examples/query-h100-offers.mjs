const baseUrl = process.env.LATENS_API_URL || "https://latens.trade";

const res = await fetch(`${baseUrl}/api/v1/agent/offers?gpu_model=H100%20SXM&limit=5`);
if (!res.ok) {
  throw new Error(`HTTP ${res.status}`);
}
const payload = await res.json();
console.log(`Matched ${payload.count} normalized H100 SXM offers from ${baseUrl}:`);
for (const offer of payload.offers ?? []) {
  console.log(
    `  [${offer.provider}] ${offer.gpu_count}x ${offer.gpu_model} (${offer.total_vram_gb} GB VRAM) @ $${offer.hourly_price_usd}/hr (${offer.price_precision}) [${offer.region}]`
  );
}
