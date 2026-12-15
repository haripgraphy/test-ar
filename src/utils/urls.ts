export function buildClientProductUrl(productId: string): string {
  const base = window.location.href.split('#')[0];
  return `${base}#/product/${encodeURIComponent(productId)}`;
}
