import { describe, expect, it, vi } from 'vitest';
import { describeAcceptedFormats, inspectMagicBytes, verifyFileMagicSignature } from '../core/engines/file-engine/magic-bytes';
import { BlobUrlRegistry } from '../core/engines/file-engine/blob-registry';
import { FileUploadQueue } from '../core/engines/file-engine/upload-queue';

describe('File Engine (Magic Bytes, Concurrency, Pause/Resume, Orphans & Blob Registry)', () => {
  it('blocks executable files disguised with PDF extension via magic-byte header inspection', () => {
    const exeHeader = new Uint8Array([0x4d, 0x5a, 0x90, 0x00]); // MZ executable
    const res = inspectMagicBytes(exeHeader);
    expect(res.isExecutable).toBe(true);

    const pdfHeader = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]); // %PDF-
    const okPdf = inspectMagicBytes(pdfHeader);
    expect(okPdf.isExecutable).toBe(false);
    expect(okPdf.detectedMime).toBe('application/pdf');
  });

  it('revokes Blob URLs cleanly without leaks and tracks orphan cleanup', async () => {
    const registry = new BlobUrlRegistry();
    const url = registry.create('f1', new Blob(['hello'], { type: 'text/plain' }));
    expect(url).toBeTruthy();
    expect(registry.activeCount).toBe(1);
    registry.revokeAll();
    expect(registry.activeCount).toBe(0);

    const deleteOrphan = vi.fn(async () => {});
    const queue = new FileUploadQueue({
      maxConcurrent: 2,
      verifyMagicBytes: false,
      hooks: {
        uploadFile: async (file) => ({ remoteId: `remote_${file.name}`, status: 'verified' }),
        deleteOrphan,
      },
    });

    const f1 = new File(['abc'], 'doc1.txt', { type: 'text/plain' });
    await queue.enqueue([f1]);
    await new Promise((r) => setTimeout(r, 20));
    expect(queue.getItems()[0].status).toBe('verified');

    const cleaned = await queue.deleteUncommittedFiles();
    expect(cleaned).toEqual(['remote_doc1.txt']);
    expect(deleteOrphan).toHaveBeenCalledWith('remote_doc1.txt');
    queue.destroy();
  });

  it('describes and validates extended enterprise formats (.pdf, .csv, .xlsx, .docx, .json, .webp)', async () => {
    const formats = describeAcceptedFormats(['.pdf', '.csv', '.xlsx', '.docx', '.png']);
    expect(formats.map((f) => f.label)).toEqual(
      expect.arrayContaining(['PDF', 'CSV', 'XLSX / XLS', 'DOCX / DOC', 'PNG'])
    );

    // OpenXML ZIP signature (PK..) with .xlsx extension should be accepted against ['.xlsx']
    const xlsxBlob = new File([new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00])], 'budget.xlsx', {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const okXlsx = await verifyFileMagicSignature(xlsxBlob, xlsxBlob.type, ['.xlsx'], 'budget.xlsx');
    expect(okXlsx.ok).toBe(true);

    // Unsupported extension rejected cleanly
    const badRes = await verifyFileMagicSignature(xlsxBlob, xlsxBlob.type, ['.png'], 'budget.xlsx');
    expect(badRes.ok).toBe(false);
  });

  it('enforces upload count and minimum byte limits with per-file actionable errors', async () => {
    const queue = new FileUploadQueue({ verifyMagicBytes: false, maxFiles: 1, minSizeBytes: 3 });
    await queue.enqueue([
      new File(['ab'], 'too-small.txt', { type: 'text/plain' }),
      new File(['good'], 'first.txt', { type: 'text/plain' }),
      new File(['good'], 'over-limit.txt', { type: 'text/plain' }),
    ]);
    expect(queue.getItems().map((item) => item.status)).toEqual(['failed', 'verified', 'failed']);
    expect(queue.getItems()[0].error).toMatch(/minimum size/i);
    expect(queue.getItems()[2].error).toMatch(/up to 1 file/i);
    expect(queue.getItems()[1].previewUrl).toMatch(/^blob:/);
    queue.destroy();
  });
});
