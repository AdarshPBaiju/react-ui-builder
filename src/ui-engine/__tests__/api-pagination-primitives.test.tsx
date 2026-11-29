import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { AxiosInstance } from 'axios';
import { ApiEngine } from '../core/engines/api-engine/api-engine';
import { drfCodec } from '../adapters/backend/drf-codec';
import { uiControlConfig } from '../../ui-host/ui-control.config';
import { buildPaginationWindow, computePageAfterPageSizeChange } from '../core/engines/pagination-engine/window-math';
import { PaginationStore } from '../core/engines/pagination-engine/pagination-store';
import { UIControlProvider } from '../react/providers/UIControlProvider';
import { Button } from '../react/primitives/Button';

describe('Axios api-engine, pagination-engine & Atomic Primitives', () => {
  it('executes single-flight 401 token refresh across concurrent requests and attaches Idempotency-Key', async () => {
    let token = 'expired-token';
    const refreshSpy = vi.fn(async () => {
      token = 'fresh-token';
      return token;
    });

    const engine = new ApiEngine(
      uiControlConfig.api,
      { getAccessToken: () => token, refreshToken: refreshSpy },
      drfCodec
    );

    const reqMock = vi.fn(async (cfg: any) => {
      if (token === 'expired-token') {
        const err: any = new Error('401');
        err.isAxiosError = true;
        err.response = { status: 401, data: { detail: 'Expired' }, headers: {} };
        err.config = cfg;
        throw err;
      }
      return { status: 200, data: { ok: true, idemp: cfg.headers?.['Idempotency-Key'] }, headers: {} };
    });

    engine.clients.registerClient('default', { request: reqMock } as unknown as AxiosInstance);

    const [a, b, c] = await Promise.all([
      engine.request({ method: 'GET', url: '/orders/1', dedupe: false }),
      engine.request({ method: 'GET', url: '/orders/2', dedupe: false }),
      engine.request({ method: 'POST', url: '/orders', data: { x: 1 } }),
    ]);

    expect(refreshSpy).toHaveBeenCalledTimes(1);
    expect((a as any).ok).toBe(true);
    expect((b as any).ok).toBe(true);
    expect((c as any).idemp).toBeTruthy();
  });

  it('builds pagination ellipsis windows and preserves row anchor on page size change', () => {
    const win = buildPaginationWindow(6, 42, 1, 1);
    expect(win).toEqual([1, 'ellipsis-left', 5, 6, 7, 'ellipsis-right', 42]);

    // Viewing page 4 of 25-row pages (item index 75) -> switching to 100 rows lands on page 1
    expect(computePageAfterPageSizeChange(4, 25, 100, 500)).toBe(1);
    expect(computePageAfterPageSizeChange(6, 25, 50, 500)).toBe(3);

    const store = new PaginationStore({ page: 1, pageSize: 25, totalItems: 200 });
    store.pushCursorPage('cur_2', true);
    expect(store.getSnapshot().canPrev).toBe(true);
    store.prevCursorPage();
    expect(store.getSnapshot().cursor).toBeNull();
  });

  it('renders width-locked loading state on Button cleanly', () => {
    render(
      <UIControlProvider config={uiControlConfig}>
        <Button loading shortcut="$mod+S">
          Save Invoice
        </Button>
      </UIControlProvider>
    );
    const btn = screen.getByRole('button');
    expect(btn).toHaveAttribute('aria-busy', 'true');
    expect(btn).toBeDisabled();
  });
});
