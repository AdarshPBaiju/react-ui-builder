/**
 * Pure-TS Rich Text HTML sanitizer & converter (React/DOM-free).
 */

export type RichTextOutputFormat = 'html' | 'markdown' | 'plain-text';

export interface SanitizeRichHtmlOptions {
  allowImages?: boolean;
}

const STRIP_WITH_CONTENT_RE =
  /<\s*(script|style|iframe|object|embed|svg|math|form|textarea|select|button)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;
const COMMENT_RE = /<!--[\s\S]*?-->/g;
const TAG_RE = /<\s*(\/?)\s*([a-zA-Z0-9:-]+)([^>]*)>/g;

const BASE_ALLOWED_TAGS = new Set([
  'p',
  'br',
  'b',
  'strong',
  'i',
  'em',
  'u',
  's',
  'strike',
  'h1',
  'h2',
  'h3',
  'h4',
  'ul',
  'ol',
  'li',
  'blockquote',
  'pre',
  'code',
  'a',
  'hr',
  'div',
  'span',
]);

const VOID_TAGS = new Set(['br', 'hr', 'img']);

export function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function sanitizeHref(rawHref: string): string | null {
  const trimmed = rawHref.trim().replace(/[\u0000-\u001F\u007F\s]+/g, '');
  if (!trimmed) return null;
  if (trimmed.startsWith('/') || trimmed.startsWith('#')) {
    return rawHref.trim();
  }
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('https://') ||
    lower.startsWith('http://') ||
    lower.startsWith('mailto:') ||
    lower.startsWith('tel:')
  ) {
    return rawHref.trim();
  }
  return null;
}

export function sanitizeImageSrc(rawSrc: string): string | null {
  const trimmed = rawSrc.trim();
  if (!trimmed) return null;
  const compact = trimmed.replace(/[\u0000-\u001F\u007F\s]+/g, '').toLowerCase();
  if (compact.startsWith('https://') || compact.startsWith('http://') || trimmed.startsWith('/')) {
    return trimmed;
  }
  if (/^data:image\/(png|jpeg|jpg|gif|webp);base64,[a-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  return null;
}

function readAttr(attrsText: string, attrName: string): string | null {
  const re = new RegExp(
    `(?:^|\\s)${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`,
    'i'
  );
  const match = re.exec(attrsText);
  if (!match) return null;
  return (match[1] ?? match[2] ?? match[3] ?? '').trim();
}

export function decodeBasicEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

export function sanitizeRichHtml(
  rawHtml: string,
  options?: SanitizeRichHtmlOptions
): string {
  if (!rawHtml || typeof rawHtml !== 'string') return '';
  const allowImages = Boolean(options?.allowImages);

  let cleaned = rawHtml
    .replace(COMMENT_RE, '')
    .replace(STRIP_WITH_CONTENT_RE, '');

  cleaned = cleaned.replace(TAG_RE, (_full, slash: string, rawName: string, attrsText: string) => {
    const tag = rawName.toLowerCase();
    const isClosing = slash === '/';

    if (tag === 'img' && !allowImages) {
      return '';
    }
    if (tag !== 'img' && !BASE_ALLOWED_TAGS.has(tag)) {
      return '';
    }

    if (isClosing) {
      return VOID_TAGS.has(tag) ? '' : `</${tag}>`;
    }

    if (tag === 'a') {
      const hrefRaw = readAttr(attrsText, 'href');
      const safeHref = hrefRaw ? sanitizeHref(hrefRaw) : null;
      if (!safeHref) return '<a>';
      return `<a href="${escapeHtmlAttr(safeHref)}" target="_blank" rel="noopener noreferrer">`;
    }

    if (tag === 'img') {
      const srcRaw = readAttr(attrsText, 'src');
      const safeSrc = srcRaw ? sanitizeImageSrc(srcRaw) : null;
      if (!safeSrc) return '';
      const altRaw = readAttr(attrsText, 'alt') ?? '';
      return `<img src="${escapeHtmlAttr(safeSrc)}" alt="${escapeHtmlAttr(altRaw)}" />`;
    }

    if (VOID_TAGS.has(tag)) {
      return `<${tag} />`;
    }

    return `<${tag}>`;
  });

  return cleaned.trim();
}

export function stripHtmlToText(html: string): string {
  if (!html || typeof html !== 'string') return '';
  const withBreaks = html
    .replace(COMMENT_RE, '')
    .replace(STRIP_WITH_CONTENT_RE, '')
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\s*\/\s*(p|div|li|blockquote|pre|h[1-4])\s*>/gi, '\n')
    .replace(/<[^>]+>/g, '');
  return decodeBasicEntities(withBreaks)
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function htmlToSimpleMarkdown(html: string): string {
  if (!html || typeof html !== 'string') return '';
  const sanitized = sanitizeRichHtml(html, { allowImages: true });
  const md = sanitized
    .replace(/<h1[^>]*>([\s\S]*?)<\/h1>/gi, '# $1\n\n')
    .replace(/<h2[^>]*>([\s\S]*?)<\/h2>/gi, '## $1\n\n')
    .replace(/<h3[^>]*>([\s\S]*?)<\/h3>/gi, '### $1\n\n')
    .replace(/<h4[^>]*>([\s\S]*?)<\/h4>/gi, '#### $1\n\n')
    .replace(/<(strong|b)[^>]*>([\s\S]*?)<\/\1>/gi, '**$2**')
    .replace(/<(em|i)[^>]*>([\s\S]*?)<\/\1>/gi, '*$2*')
    .replace(/<u[^>]*>([\s\S]*?)<\/u>/gi, '__$1__')
    .replace(/<code[^>]*>([\s\S]*?)<\/code>/gi, '`$1`')
    .replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/gi, '> $1\n\n')
    .replace(/<li[^>]*>([\s\S]*?)<\/li>/gi, '- $1\n')
    .replace(/<a[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, '[$2]($1)')
    .replace(/<img[^>]*src="([^"]*)"[^>]*alt="([^"]*)"[^>]*\/?>/gi, '![$2]($1)')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|ul|ol|pre)>/gi, '\n\n')
    .replace(/<[^>]+>/g, '');
  return decodeBasicEntities(md)
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function formatRichTextOutput(
  rawHtml: string,
  format: RichTextOutputFormat = 'html',
  options?: SanitizeRichHtmlOptions
): string {
  const sanitized = sanitizeRichHtml(rawHtml, options);
  if (format === 'plain-text') return stripHtmlToText(sanitized);
  if (format === 'markdown') return htmlToSimpleMarkdown(sanitized);
  return sanitized;
}

export function valueToEditorHtml(
  raw: unknown,
  options?: SanitizeRichHtmlOptions
): string {
  if (typeof raw !== 'string' || !raw.trim()) return '';
  if (/<[a-z][\s\S]*>/i.test(raw)) {
    return sanitizeRichHtml(raw, options);
  }
  // Convert plain text / simple line breaks to safe paragraphs
  const escaped = raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return escaped
    .split(/\n{2,}/)
    .map((block) => `<p>${block.replace(/\n/g, '<br />')}</p>`)
    .join('');
}
