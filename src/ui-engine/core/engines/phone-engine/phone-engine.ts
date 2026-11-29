import { COUNTRIES, COUNTRIES_BY_DIAL_DESC, COUNTRY_MAP, type CountryDialMeta } from '../../data/countries';

export interface ParsedPhoneValue {
  country: string;
  dialCode: string;
  national: string;
  formatted: string;
  e164: string;
  extension?: string;
  isValid: boolean;
}

export function filterCountries(
  query: string,
  options: { preferred?: string[]; allowed?: string[]; excluded?: string[] } = {}
): CountryDialMeta[] {
  let pool = COUNTRIES;
  if (options.allowed?.length) {
    const allowSet = new Set(options.allowed);
    pool = pool.filter((c) => allowSet.has(c.iso2));
  }
  if (options.excluded?.length) {
    const exSet = new Set(options.excluded);
    pool = pool.filter((c) => !exSet.has(c.iso2));
  }

  const rawQ = query.trim().toLowerCase();
  const qNoPlus = rawQ.startsWith('+') ? rawQ.slice(1) : rawQ;
  const filtered = rawQ
    ? pool.filter(
        (c) =>
          c.name.toLowerCase().includes(rawQ) ||
          c.iso2.toLowerCase().includes(rawQ) ||
          c.dialCode.includes(rawQ) ||
          (qNoPlus.length > 0 && c.dialCode.slice(1).startsWith(qNoPlus))
      )
    : pool;

  if (!options.preferred?.length) return filtered;
  const prefOrder = new Map(options.preferred.map((iso, idx) => [iso, idx]));
  return [...filtered].sort((a, b) => {
    const pa = prefOrder.get(a.iso2) ?? 999;
    const pb = prefOrder.get(b.iso2) ?? 999;
    return pa - pb;
  });
}

export function formatNationalDigits(digits: string, mask: string): string {
  if (!digits) return '';
  let out = '';
  let dIdx = 0;
  for (let i = 0; i < mask.length && dIdx < digits.length; i++) {
    if (mask[i] === '#') {
      out += digits[dIdx++];
    } else {
      out += mask[i];
    }
  }
  if (dIdx < digits.length) {
    out += digits.slice(dIdx);
  }
  return out;
}

/**
 * Intelligent paste & input parser: detects international prefixes (+91, +1, +971),
 * strips trunk leading zeros, preserves shared dial-code fallback country (e.g. CA vs US on +1),
 * formats national number, and validates digit bounds.
 */
export function parsePhoneInput(
  rawInput: string,
  fallbackIso2 = 'IN',
  extension?: string
): ParsedPhoneValue {
  const trimmed = rawInput.trim();
  const fallbackCountry = COUNTRY_MAP.get(fallbackIso2) ?? COUNTRIES[0];
  let matchedCountry = fallbackCountry;
  let digits = trimmed.replace(/\D/g, '');

  if (trimmed.startsWith('+')) {
    // Match longest dial code first (e.g. +971 before +91)
    for (const c of COUNTRIES_BY_DIAL_DESC) {
      const codeDigits = c.dialCode.slice(1);
      if (digits.startsWith(codeDigits)) {
        // If fallbackIso2 shares the exact matched dialCode length/prefix (e.g. CA +1 vs US +1), preserve user's chosen country
        if (
          fallbackCountry.dialCode.length === c.dialCode.length &&
          digits.startsWith(fallbackCountry.dialCode.slice(1))
        ) {
          matchedCountry = fallbackCountry;
          digits = digits.slice(fallbackCountry.dialCode.slice(1).length);
        } else {
          matchedCountry = c;
          digits = digits.slice(codeDigits.length);
        }
        break;
      }
    }
  } else if (digits.startsWith('0') && digits.length > matchedCountry.minDigits) {
    digits = digits.replace(/^0+/, '');
  }

  digits = digits.slice(0, matchedCountry.maxDigits + 2);
  const formatted = formatNationalDigits(digits, matchedCountry.formatMask);
  const e164 = digits ? `${matchedCountry.dialCode}${digits}` : '';
  const isValid =
    digits.length >= matchedCountry.minDigits && digits.length <= matchedCountry.maxDigits;

  return {
    country: matchedCountry.iso2,
    dialCode: matchedCountry.dialCode,
    national: digits,
    formatted,
    e164,
    extension: extension || undefined,
    isValid,
  };
}
