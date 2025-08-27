export function formatMoneyExact(value: number, options?: { symbol?: string; decimals?: number }) {
  const { symbol = "$", decimals = 2 } = options || {};
  const formatter = new Intl.NumberFormat(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  const safe = Number.isFinite(value) ? value : 0;
  return `${symbol}${formatter.format(safe)}`;
}
