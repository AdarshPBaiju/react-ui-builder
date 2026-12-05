import { EngineInput } from '../../react/primitives/EngineInput';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy, type RenderTask } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

type PageInfo = { number: number; width: number; height: number };

export const PdfCanvasViewer: React.FC<{ src: string; name: string; zoom: number; rotation: number }> = ({ src, name, zoom, rotation }) => {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [pages, setPages] = useState<PageInfo[]>([]);
  const [error, setError] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageDraft, setPageDraft] = useState('1');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [visiblePages, setVisiblePages] = useState<Set<number>>(() => new Set());
  const stageRef = useRef<HTMLDivElement>(null);
  const pageNodes = useRef(new Map<number, HTMLDivElement>());
  const pageObserver = useRef<IntersectionObserver | null>(null);
  const pageCount = useRef(0);

  useEffect(() => {
    let alive = true;
    setPdf(null); setPages([]); setError(''); setCurrentPage(1); setVisiblePages(new Set()); pageCount.current = 0;
    const task = getDocument({ url: src });
    void task.promise.then(async (doc) => {
      if (!alive) { void task.destroy(); return; }
      setPdf(doc);
      pageCount.current = doc.numPages;
      const info: PageInfo[] = [];
      // Yield periodically so large documents do not monopolize the main thread.
      for (let first = 1; first <= doc.numPages; first += 16) {
        const stop = Math.min(doc.numPages, first + 15);
        const batch = await Promise.all(Array.from({ length: stop - first + 1 }, async (_, offset) => {
          const number = first + offset;
          const page = await doc.getPage(number);
          const viewport = page.getViewport({ scale: 1 });
          return { number, width: viewport.width, height: viewport.height };
        }));
        if (!alive) return;
        info.push(...batch);
        setPages([...info]);
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      }
    }).catch((reason: unknown) => { if (alive) setError(reason instanceof Error ? reason.message : 'Unable to open this PDF.'); });
    return () => { alive = false; void task.destroy(); setPdf(null); };
  }, [src, loadAttempt]);

  useEffect(() => {
    const root = stageRef.current;
    if (!root) return;
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      setVisiblePages((previous) => {
        const next = new Set(previous);
        for (const entry of entries) {
          const page = Number((entry.target as HTMLElement).dataset.page);
          if (entry.isIntersecting) next.add(page);
          else next.delete(page);
        }
        return next;
      });
      if (visible[0]) setCurrentPage(Number((visible[0].target as HTMLElement).dataset.page));
    }, { root, rootMargin: '160% 0px 160% 0px', threshold: 0 });
    pageObserver.current = observer;
    pageNodes.current.forEach((node) => observer.observe(node));
    return () => { observer.disconnect(); pageObserver.current = null; };
  }, []);

  useEffect(() => setPageDraft(String(currentPage)), [currentPage]);

  const registerPage = useCallback((pageNumber: number, node: HTMLDivElement | null) => {
    if (node) {
      pageNodes.current.set(pageNumber, node);
      pageObserver.current?.observe(node);
    } else {
      const previous = pageNodes.current.get(pageNumber);
      if (previous) pageObserver.current?.unobserve(previous);
      pageNodes.current.delete(pageNumber);
    }
  }, []);

  const jumpToPage = (value: number) => {
    const page = Math.max(1, Math.min(pageCount.current || 1, Math.floor(value) || 1));
    pageNodes.current.get(page)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    setCurrentPage(page);
  };

  return <div className="flex h-full min-h-0 w-full flex-col" aria-label={`${name} PDF viewer`}>
    <div className="flex shrink-0 items-center justify-center gap-2 border-b border-[var(--uie-border-subtle)] bg-[var(--uie-bg-elevated)] px-3 py-1.5 text-xs">
      <button type="button" disabled={currentPage <= 1} aria-label="Previous page" onClick={() => jumpToPage(currentPage - 1)} className="rounded p-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)]"><ChevronLeft className="h-4 w-4" /></button>
      <label className="flex items-center gap-1">Page <EngineInput aria-label="PDF page number" type="number" min={1} max={pageCount.current || 1} value={pageDraft} onChange={(event) => setPageDraft(event.target.value)} onBlur={() => jumpToPage(Number(pageDraft))} onKeyDown={(event) => { if (event.key === 'Enter') { jumpToPage(Number(pageDraft)); event.currentTarget.blur(); } }} className="w-14 rounded border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] px-1 py-0.5" /> / {pageCount.current || '…'}</label>
      <button type="button" disabled={currentPage >= pageCount.current} aria-label="Next page" onClick={() => jumpToPage(currentPage + 1)} className="rounded p-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--uie-accent-primary)]"><ChevronRight className="h-4 w-4" /></button>
      <span className="text-[var(--uie-text-muted)]">Scroll to read <span className="sr-only">at </span>{Math.round(zoom * 100)}% zoom</span>
    </div>
    <div ref={stageRef} className="uie-scroll-thin min-h-0 flex-1 overflow-auto bg-neutral-700 p-4">
      {error ? <div role="alert" className="mx-auto mt-8 max-w-xl rounded border border-red-300 bg-white p-4 text-sm text-red-700">PDF preview failed: {error}<button className="ml-2 underline focus-visible:outline focus-visible:outline-2" type="button" onClick={() => setLoadAttempt((attempt) => attempt + 1)}>Reload file</button></div> : !pdf || pages.length === 0 ? <div role="status" className="mx-auto mt-8 rounded bg-[var(--uie-bg-surface)] px-4 py-3 text-sm text-[var(--uie-text-secondary)]">{pdf ? 'Preparing page layout…' : 'Opening PDF…'}</div> : pages.map((page) => <PdfPage key={page.number} pdf={pdf} page={page} zoom={zoom} rotation={rotation} visible={visiblePages.has(page.number)} register={registerPage} />)}
    </div>
  </div>;
};

const PdfPage: React.FC<{ pdf: PDFDocumentProxy | null; page: PageInfo; zoom: number; rotation: number; visible: boolean; register: (pageNumber: number, node: HTMLDivElement | null) => void }> = ({ pdf, page, zoom, rotation, visible, register }) => {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const setNode = useCallback((node: HTMLDivElement | null) => {
    wrapRef.current = node;
    register(page.number, node);
  }, [page.number, register]);
  const [stageWidth, setStageWidth] = useState(0);
  useEffect(() => {
    const node = wrapRef.current;
    if (!node) return;
    const stage = node.parentElement;
    const measure = () => setStageWidth(stage?.clientWidth ?? 900);
    measure();
    const resizeObserver = typeof ResizeObserver !== 'undefined' && stage ? new ResizeObserver(measure) : null;
    if (resizeObserver && stage) resizeObserver.observe(stage);
    else window.addEventListener('resize', measure, { passive: true });
    return () => { resizeObserver?.disconnect(); window.removeEventListener('resize', measure); };
  }, []);
  useEffect(() => {
    if (!pdf || !visible || !canvasRef.current) return;
    let alive = true;
    let renderTask: RenderTask | undefined;
    const canvas = canvasRef.current;
    void pdf.getPage(page.number).then((pdfPage) => {
      if (!alive) return;
      const rotated = rotation % 180 !== 0;
      const displayWidth = rotated ? page.height : page.width;
      const scale = Math.max(0.25, Math.min(1.5, (stageWidth || 900) / displayWidth) * zoom);
      const viewport = pdfPage.getViewport({ scale, rotation });
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.ceil(viewport.width * ratio);
      canvas.height = Math.ceil(viewport.height * ratio);
      canvas.style.width = `${viewport.width}px`;
      canvas.style.height = `${viewport.height}px`;
      const context = canvas.getContext('2d');
      if (context) renderTask = pdfPage.render({ canvas, canvasContext: context, viewport, transform: ratio === 1 ? undefined : [ratio, 0, 0, ratio, 0, 0] });
      return renderTask?.promise;
    }).catch(() => undefined);
    return () => { alive = false; renderTask?.cancel(); };
  }, [pdf, page.number, page.width, page.height, zoom, rotation, visible, stageWidth]);
  const rotated = rotation % 180 !== 0;
  const displayWidth = rotated ? page.height : page.width;
  const displayHeight = rotated ? page.width : page.height;
  const baseScale = Math.min(1.5, (stageWidth || 900) / displayWidth) * zoom;
  const width = displayWidth * baseScale;
  const height = displayHeight * baseScale;
  return <div ref={setNode} data-page={page.number} className="mx-auto mb-4 w-fit max-w-full bg-white shadow-xl" style={{ minHeight: Math.max(240, height), minWidth: Math.min(width, 240), contentVisibility: 'auto', containIntrinsicSize: `auto ${Math.max(240, height)}px` }}>
    {visible && pdf ? <canvas ref={canvasRef} aria-label={`PDF page ${page.number}`} className="block max-w-full" /> : <div className="flex items-center justify-center text-xs text-gray-400" style={{ width, height: Math.max(240, height) }}>Page {page.number}</div>}
  </div>;
};
