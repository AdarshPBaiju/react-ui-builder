import '@testing-library/jest-dom/vitest';

// React Router's data router creates a Request for in-memory navigations. Node's
// undici Request rejects jsdom's cross-realm AbortSignal, so keep the signal on
// the test Request object while letting the native Request initialize normally.
const NativeRequest = globalThis.Request;
if (typeof NativeRequest !== 'undefined') {
  class TestRequest extends NativeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      const { signal, ...nativeInit } = init ?? {};
      super(input, nativeInit);
      if (signal) Object.defineProperty(this, 'signal', { configurable: true, value: signal });
    }
  }
  globalThis.Request = TestRequest as typeof Request;
}

class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

class IntersectionObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = ResizeObserverMock as unknown as typeof ResizeObserver;
}

if (typeof globalThis.IntersectionObserver === 'undefined') {
  globalThis.IntersectionObserver = IntersectionObserverMock as unknown as typeof IntersectionObserver;
}

if (typeof globalThis.matchMedia === 'undefined') {
  globalThis.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof matchMedia;
}

if (typeof Element !== 'undefined' && !Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => {};
}

if (typeof window !== 'undefined') {
  Object.defineProperty(window, 'scrollTo', { configurable: true, value: () => {} });
}
