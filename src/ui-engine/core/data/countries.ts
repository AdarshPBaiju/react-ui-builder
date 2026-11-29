export interface CountryDialMeta {
  iso2: string;
  name: string;
  dialCode: string;
  minDigits: number;
  maxDigits: number;
  formatMask: string;
  flagColors: [string, string, string];
}

export const COUNTRIES: CountryDialMeta[] = [
  { iso2: 'US', name: 'United States', dialCode: '+1', minDigits: 10, maxDigits: 10, formatMask: '(###) ###-####', flagColors: ['#b22234', '#ffffff', '#3c3b6e'] },
  { iso2: 'IN', name: 'India', dialCode: '+91', minDigits: 10, maxDigits: 10, formatMask: '##### #####', flagColors: ['#ff9933', '#ffffff', '#138808'] },
  { iso2: 'GB', name: 'United Kingdom', dialCode: '+44', minDigits: 10, maxDigits: 10, formatMask: '#### ######', flagColors: ['#012169', '#ffffff', '#c8102e'] },
  { iso2: 'AE', name: 'United Arab Emirates', dialCode: '+971', minDigits: 9, maxDigits: 9, formatMask: '## ### ####', flagColors: ['#ff0000', '#00732f', '#000000'] },
  { iso2: 'DE', name: 'Germany', dialCode: '+49', minDigits: 10, maxDigits: 11, formatMask: '### ########', flagColors: ['#000000', '#dd0000', '#ffce00'] },
  { iso2: 'FR', name: 'France', dialCode: '+33', minDigits: 9, maxDigits: 9, formatMask: '# ## ## ## ##', flagColors: ['#0055a4', '#ffffff', '#ef4135'] },
  { iso2: 'SG', name: 'Singapore', dialCode: '+65', minDigits: 8, maxDigits: 8, formatMask: '#### ####', flagColors: ['#ef3340', '#ffffff', '#ef3340'] },
  { iso2: 'AU', name: 'Australia', dialCode: '+61', minDigits: 9, maxDigits: 9, formatMask: '### ### ###', flagColors: ['#00008b', '#ffffff', '#ff0000'] },
  { iso2: 'CA', name: 'Canada', dialCode: '+1', minDigits: 10, maxDigits: 10, formatMask: '(###) ###-####', flagColors: ['#ff0000', '#ffffff', '#ff0000'] },
  { iso2: 'JP', name: 'Japan', dialCode: '+81', minDigits: 10, maxDigits: 10, formatMask: '##-####-####', flagColors: ['#ffffff', '#bc002d', '#ffffff'] },
  { iso2: 'NL', name: 'Netherlands', dialCode: '+31', minDigits: 9, maxDigits: 9, formatMask: '# ########', flagColors: ['#ae1c28', '#ffffff', '#21468b'] },
  { iso2: 'CH', name: 'Switzerland', dialCode: '+41', minDigits: 9, maxDigits: 9, formatMask: '## ### ## ##', flagColors: ['#d52b1e', '#ffffff', '#d52b1e'] },
  { iso2: 'ES', name: 'Spain', dialCode: '+34', minDigits: 9, maxDigits: 9, formatMask: '### ### ###', flagColors: ['#aa151b', '#f1bf00', '#aa151b'] },
  { iso2: 'IT', name: 'Italy', dialCode: '+39', minDigits: 9, maxDigits: 10, formatMask: '### #######', flagColors: ['#009246', '#ffffff', '#ce2b37'] },
  { iso2: 'SE', name: 'Sweden', dialCode: '+46', minDigits: 9, maxDigits: 10, formatMask: '##-### ## ##', flagColors: ['#006aa7', '#fecc00', '#006aa7'] },
  { iso2: 'NO', name: 'Norway', dialCode: '+47', minDigits: 8, maxDigits: 8, formatMask: '### ## ###', flagColors: ['#ba0c2f', '#ffffff', '#00205b'] },
  { iso2: 'IE', name: 'Ireland', dialCode: '+353', minDigits: 9, maxDigits: 9, formatMask: '## ### ####', flagColors: ['#169b62', '#ffffff', '#ff883e'] },
  { iso2: 'PL', name: 'Poland', dialCode: '+48', minDigits: 9, maxDigits: 9, formatMask: '### ### ###', flagColors: ['#ffffff', '#dc143c', '#dc143c'] },
  { iso2: 'BR', name: 'Brazil', dialCode: '+55', minDigits: 10, maxDigits: 11, formatMask: '## #####-####', flagColors: ['#009c3b', '#ffdf00', '#002776'] },
  { iso2: 'MX', name: 'Mexico', dialCode: '+52', minDigits: 10, maxDigits: 10, formatMask: '## #### ####', flagColors: ['#006847', '#ffffff', '#ce1126'] },
  { iso2: 'SA', name: 'Saudi Arabia', dialCode: '+966', minDigits: 9, maxDigits: 9, formatMask: '## ### ####', flagColors: ['#006c35', '#ffffff', '#006c35'] },
  { iso2: 'QA', name: 'Qatar', dialCode: '+974', minDigits: 8, maxDigits: 8, formatMask: '#### ####', flagColors: ['#ffffff', '#8d1b3d', '#8d1b3d'] },
  { iso2: 'KR', name: 'South Korea', dialCode: '+82', minDigits: 9, maxDigits: 10, formatMask: '##-####-####', flagColors: ['#ffffff', '#cd2e3a', '#0047a0'] },
  { iso2: 'CN', name: 'China', dialCode: '+86', minDigits: 11, maxDigits: 11, formatMask: '### #### ####', flagColors: ['#de2910', '#ffde00', '#de2910'] },
  { iso2: 'MY', name: 'Malaysia', dialCode: '+60', minDigits: 9, maxDigits: 10, formatMask: '##-### ####', flagColors: ['#010066', '#cc0001', '#ffcc00'] },
  { iso2: 'ID', name: 'Indonesia', dialCode: '+62', minDigits: 9, maxDigits: 12, formatMask: '###-####-####', flagColors: ['#ce1126', '#ce1126', '#ffffff'] },
  { iso2: 'PH', name: 'Philippines', dialCode: '+63', minDigits: 10, maxDigits: 10, formatMask: '### ### ####', flagColors: ['#0038a8', '#ce1126', '#fcd116'] },
  { iso2: 'NZ', name: 'New Zealand', dialCode: '+64', minDigits: 8, maxDigits: 10, formatMask: '## ### ####', flagColors: ['#00247d', '#ffffff', '#cc142b'] },
  { iso2: 'ZA', name: 'South Africa', dialCode: '+27', minDigits: 9, maxDigits: 9, formatMask: '## ### ####', flagColors: ['#007a4d', '#ffb612', '#002395'] },
  { iso2: 'NG', name: 'Nigeria', dialCode: '+234', minDigits: 10, maxDigits: 10, formatMask: '### ### ####', flagColors: ['#008751', '#ffffff', '#008751'] },
  { iso2: 'IL', name: 'Israel', dialCode: '+972', minDigits: 9, maxDigits: 9, formatMask: '##-###-####', flagColors: ['#0038b8', '#ffffff', '#0038b8'] },
  { iso2: 'TR', name: 'Turkey', dialCode: '+90', minDigits: 10, maxDigits: 10, formatMask: '### ### ## ##', flagColors: ['#e30a17', '#ffffff', '#e30a17'] },
];

export const COUNTRY_MAP = new Map(COUNTRIES.map((c) => [c.iso2, c]));

/** Pre-sorted longest dial code first so international prefix detection runs in O(n) with zero allocations */
export const COUNTRIES_BY_DIAL_DESC = [...COUNTRIES].sort(
  (a, b) => b.dialCode.length - a.dialCode.length
);
