const numberFormatCache = new Map<string, Intl.NumberFormat>();

export function formatCurrencyValue(
  amount: number,
  currency = 'USD',
  locale = 'en-US'
): string {
  const key = `${locale}:${currency}`;
  let fmt = numberFormatCache.get(key);
  if (!fmt) {
    fmt = new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    });
    numberFormatCache.set(key, fmt);
  }
  return fmt.format(Number.isFinite(amount) ? amount : 0);
}

export function parseLocaleNumber(input: string, locale = 'en-US'): number | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  // Detect European comma-decimal formats (e.g. 1.234,56) vs US/IN (1,234.56)
  const usesCommaDecimal = locale.startsWith('de') || locale.startsWith('fr') || /,\d{1,2}$/.test(trimmed);
  const normalized = usesCommaDecimal
    ? trimmed.replace(/[^\d,-]/g, '').replace(',', '.')
    : trimmed.replace(/[^\d.-]/g, '');
  const n = Number(normalized);
  return Number.isFinite(n) ? n : null;
}

const SAFE_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:']);

export function sanitizeHref(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '#';
  if (trimmed.startsWith('/') || trimmed.startsWith('#')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    return SAFE_PROTOCOLS.has(parsed.protocol) ? trimmed : '#';
  } catch {
    return '#';
  }
}

export function sanitizeHtmlBasic(html: string): string {
  return html
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/\son\w+="[^"]*"/gi, '')
    .replace(/\son\w+='[^']*'/gi, '')
    .replace(/javascript:/gi, 'blocked:');
}
