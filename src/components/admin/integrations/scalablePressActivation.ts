export function artworkProblem(hasDefault: boolean, personalized: boolean, uploadsEnabled: boolean) {
  if (hasDefault || (personalized && uploadsEnabled)) return null;
  return personalized
    ? "Customer uploads are off. Enable uploads or add default artwork before activation."
    : "Add production artwork in Scalable Press print settings or keep this product in draft.";
}

export function marginProblem(sku: string, price: number, cost: number | null) {
  if (cost == null || cost <= 0) return `${sku} needs a verified supplier cost before activation.`;
  return Math.round(price * 100) < Math.round(cost * 100)
    ? `${sku} would lose money with free shipping. Set the price to at least $${cost.toFixed(2)} or keep it in draft.`
    : null;
}

export function suggestedPrice(total: number, shipping: number, markup: number) {
  const baseCents = Math.round(total * 100) - Math.round(shipping * 100);
  const basisPoints = Math.round(markup * 100);
  return Math.round(baseCents * (10000 + basisPoints) / 10000) / 100;
}
