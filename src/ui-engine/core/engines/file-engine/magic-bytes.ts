/**
 * Binary magic-byte header inspector & multi-format validator supporting all common
 * enterprise document, image, spreadsheet, archive, text, and media formats.
 */

export interface SupportedFormatMeta {
  id: string;
  label: string;
  extensions: string[];
  mimes: string[];
  category: 'document' | 'image' | 'spreadsheet' | 'data' | 'archive' | 'media';
}

export const SUPPORTED_FILE_FORMATS: SupportedFormatMeta[] = [
  { id: 'pdf', label: 'PDF', extensions: ['.pdf'], mimes: ['application/pdf'], category: 'document' },
  { id: 'png', label: 'PNG', extensions: ['.png'], mimes: ['image/png'], category: 'image' },
  { id: 'jpeg', label: 'JPG / JPEG', extensions: ['.jpg', '.jpeg'], mimes: ['image/jpeg'], category: 'image' },
  { id: 'webp', label: 'WEBP', extensions: ['.webp'], mimes: ['image/webp'], category: 'image' },
  { id: 'gif', label: 'GIF', extensions: ['.gif'], mimes: ['image/gif'], category: 'image' },
  { id: 'svg', label: 'SVG', extensions: ['.svg'], mimes: ['image/svg+xml'], category: 'image' },
  { id: 'csv', label: 'CSV', extensions: ['.csv'], mimes: ['text/csv', 'application/csv'], category: 'spreadsheet' },
  {
    id: 'xlsx',
    label: 'XLSX / XLS',
    extensions: ['.xlsx', '.xls'],
    mimes: [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
    ],
    category: 'spreadsheet',
  },
  {
    id: 'docx',
    label: 'DOCX / DOC',
    extensions: ['.docx', '.doc'],
    mimes: [
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/msword',
    ],
    category: 'document',
  },
  { id: 'json', label: 'JSON', extensions: ['.json'], mimes: ['application/json'], category: 'data' },
  { id: 'txt', label: 'TXT / MD', extensions: ['.txt', '.md', '.log'], mimes: ['text/plain', 'text/markdown'], category: 'data' },
  { id: 'zip', label: 'ZIP', extensions: ['.zip'], mimes: ['application/zip', 'application/x-zip-compressed'], category: 'archive' },
];

export function describeAcceptedFormats(accept?: string[]): SupportedFormatMeta[] {
  if (!accept || accept.length === 0 || accept.includes('*/*')) {
    return SUPPORTED_FILE_FORMATS;
  }
  const normalized = accept.map((a) => a.trim().toLowerCase());
  const matched = SUPPORTED_FILE_FORMATS.filter((fmt) =>
    normalized.some((pat) => {
      if (pat.endsWith('/*')) {
        const prefix = pat.slice(0, -1);
        return fmt.mimes.some((m) => m.startsWith(prefix));
      }
      if (pat.startsWith('.')) {
        return fmt.extensions.includes(pat);
      }
      return fmt.mimes.includes(pat);
    })
  );
  return matched.length > 0
    ? matched
    : normalized.map((pat) => ({
        id: pat,
        label: pat.replace(/^\./, '').toUpperCase(),
        extensions: pat.startsWith('.') ? [pat] : [],
        mimes: pat.includes('/') ? [pat] : [],
        category: 'document',
      }));
}

interface MagicSignature {
  mime: string;
  bytes: number[];
  offset?: number;
}

const SIGNATURES: MagicSignature[] = [
  { mime: 'application/pdf', bytes: [0x25, 0x50, 0x44, 0x46] }, // %PDF
  { mime: 'image/png', bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  { mime: 'image/jpeg', bytes: [0xff, 0xd8, 0xff] },
  { mime: 'image/gif', bytes: [0x47, 0x49, 0x46, 0x38] },
  { mime: 'application/zip', bytes: [0x50, 0x4b, 0x03, 0x04] }, // ZIP + DOCX/XLSX/PPTX OpenXML
  { mime: 'application/x-ole-storage', bytes: [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1] }, // Legacy .doc/.xls/.ppt
  { mime: 'application/gzip', bytes: [0x1f, 0x8b, 0x08] },
  { mime: 'image/bmp', bytes: [0x42, 0x4d] },
  { mime: 'application/rtf', bytes: [0x7b, 0x5c, 0x72, 0x74, 0x66] }, // {\rtf
];

const EXECUTABLE_MZ = [0x4d, 0x5a]; // Windows PE .exe/.dll
const EXECUTABLE_ELF = [0x7f, 0x45, 0x4c, 0x46]; // Linux ELF
const EXECUTABLE_SHEBANG = [0x23, 0x21]; // #! script

function startsWithBytes(buf: Uint8Array, sig: number[], offset = 0): boolean {
  if (buf.length < offset + sig.length) return false;
  return sig.every((b, idx) => buf[offset + idx] === b);
}

export function inspectMagicBytes(headerBytes: Uint8Array): {
  isExecutable: boolean;
  detectedMime: string | null;
} {
  if (
    startsWithBytes(headerBytes, EXECUTABLE_MZ) ||
    startsWithBytes(headerBytes, EXECUTABLE_ELF) ||
    startsWithBytes(headerBytes, EXECUTABLE_SHEBANG)
  ) {
    return { isExecutable: true, detectedMime: 'application/x-executable' };
  }

  // RIFF....WEBP
  if (
    startsWithBytes(headerBytes, [0x52, 0x49, 0x46, 0x46], 0) &&
    startsWithBytes(headerBytes, [0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return { isExecutable: false, detectedMime: 'image/webp' };
  }

  for (const sig of SIGNATURES) {
    if (startsWithBytes(headerBytes, sig.bytes, sig.offset ?? 0)) {
      return { isExecutable: false, detectedMime: sig.mime };
    }
  }

  // Lightweight SVG text sniff
  try {
    const textHead = new TextDecoder().decode(headerBytes).trim().toLowerCase();
    if (textHead.startsWith('<svg') || textHead.startsWith('<?xml')) {
      return { isExecutable: false, detectedMime: 'image/svg+xml' };
    }
  } catch {
    // Ignore non-UTF8 header bytes
  }

  return { isExecutable: false, detectedMime: null };
}

function fileMatchesAcceptPattern(
  pattern: string,
  mimeToCheck: string | null,
  fileName?: string
): boolean {
  const pat = pattern.trim().toLowerCase();
  if (pat === '*/*') return true;
  if (pat.startsWith('.')) {
    return Boolean(fileName && fileName.toLowerCase().endsWith(pat));
  }
  if (!mimeToCheck) return false;
  const lowerMime = mimeToCheck.toLowerCase();
  if (pat.endsWith('/*')) return lowerMime.startsWith(pat.slice(0, -1));
  return lowerMime === pat;
}

const OPENXML_ZIP_EXTENSIONS = ['.docx', '.xlsx', '.pptx'];
const LEGACY_OLE_EXTENSIONS = ['.doc', '.xls', '.ppt'];

async function readBlobBuffer(slice: Blob): Promise<ArrayBuffer> {
  if (typeof slice.arrayBuffer === 'function') {
    return slice.arrayBuffer();
  }
  if (typeof FileReader !== 'undefined') {
    return new Promise<ArrayBuffer>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve((reader.result as ArrayBuffer) ?? new ArrayBuffer(0));
      reader.onerror = () => reject(reader.error ?? new Error('Failed to read file bytes'));
      reader.readAsArrayBuffer(slice);
    });
  }
  if (typeof Response !== 'undefined') {
    return new Response(slice).arrayBuffer();
  }
  return new ArrayBuffer(0);
}

export async function verifyFileMagicSignature(
  file: Blob,
  declaredMime: string,
  expectedAccept?: string[],
  fileName?: string
): Promise<{ ok: boolean; reason?: string; detectedMime: string | null }> {
  const resolvedName = fileName ?? (typeof File !== 'undefined' && file instanceof File ? file.name : undefined);
  const slice = file.slice(0, 64);
  const buffer = await readBlobBuffer(slice);
  const bytes = new Uint8Array(buffer);
  const { isExecutable, detectedMime } = inspectMagicBytes(bytes);

  if (isExecutable) {
    return {
      ok: false,
      detectedMime,
      reason: 'Blocked potentially unsafe executable file disguised with a different extension.',
    };
  }

  if (expectedAccept && expectedAccept.length > 0) {
    const lowerName = resolvedName?.toLowerCase() ?? '';
    const isZipOpenXml =
      detectedMime === 'application/zip' &&
      OPENXML_ZIP_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
    const isOleOffice =
      detectedMime === 'application/x-ole-storage' &&
      LEGACY_OLE_EXTENSIONS.some((ext) => lowerName.endsWith(ext));

    const effectiveMime = isZipOpenXml || isOleOffice ? declaredMime || detectedMime : detectedMime ?? declaredMime;

    const matches = expectedAccept.some(
      (pat) =>
        fileMatchesAcceptPattern(pat, effectiveMime, resolvedName) ||
        fileMatchesAcceptPattern(pat, declaredMime, resolvedName)
    );

    if (!matches) {
      return {
        ok: false,
        detectedMime,
        reason: `Unsupported file format (${detectedMime ?? (declaredMime || resolvedName || 'unknown')}).`,
      };
    }
  }

  return { ok: true, detectedMime };
}
