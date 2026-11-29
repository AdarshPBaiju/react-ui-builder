const DEFAULT_MESSAGES: Record<string, string> = {
  REQUIRED: '{{label}} is required.',
  MIN_VALUE: '{{label}} must be at least {{min}}.',
  MAX_VALUE: '{{label}} must be at most {{max}}.',
  MIN_LENGTH: '{{label}} must be at least {{minLength}} characters.',
  MAX_LENGTH: '{{label}} must be at most {{maxLength}} characters.',
  INVALID_EMAIL: 'Enter a valid email address.',
  INVALID_URL: 'Enter a valid URL starting with http:// or https://.',
  PATTERN_MISMATCH: '{{label}} format is invalid.',
  INVALID_PHONE: 'Enter a valid phone number for the selected country.',
  INVALID_TEMPORAL_RANGE: 'End date/time must not precede the start date/time.',
  CONTRAST_TOO_LOW: 'Color contrast {{ratio}}:1 is below the {{target}} requirement.',
  SERVER_SYSTEM_ERROR: 'We could not complete your request due to a server error. Please retry.',
};

export type MessageTranslator = (code: string, params?: Record<string, string | number>, fallback?: string) => string;

export function formatErrorMessage(
  code: string,
  params: Record<string, string | number> = {},
  fallback?: string,
  translator?: MessageTranslator
): string {
  if (translator) {
    return translator(code, params, fallback);
  }
  const template = fallback || DEFAULT_MESSAGES[code] || code;
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) =>
    params[key] !== undefined ? String(params[key]) : ''
  );
}
