const baseUrl = process.env.LATENS_API_URL || "https://latens.trade";
const wallet = process.env.LATENS_WALLET || "";

const headers = { Accept: "application/json" };
if (/^0x[a-fA-F0-9]{40}$/.test(wallet)) {
  headers["X-Latens-Wallet"] = wallet;
}

const res = await fetch(`${baseUrl}/api/v1/agent/offers?model=H100%20SXM&limit=5`, {
  headers,
});
if (!res.ok) {
  throw new Error(`HTTP ${res.status}`);
}
const payload = await res.json();
const offers = payload.data ?? payload.offers ?? [];
const tier = res.headers.get("x-latens-holder-tier") || "open";

console.log(`Matched ${offers.length} normalized H100 SXM offers from ${baseUrl} (tier: ${tier}):`);
for (const offer of offers) {
  console.log(
    `  [${offer.provider}] ${offer.gpu_count}x ${offer.gpu_model} (${offer.total_vram_gb} GB VRAM) @ $${offer.hourly_price_usd}/hr (${offer.price_precision}) [${offer.region}]`
  );
}
