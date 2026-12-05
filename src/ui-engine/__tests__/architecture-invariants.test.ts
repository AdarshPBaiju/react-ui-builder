/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';

const ALL_SOURCE_RAW = import.meta.glob<string>(
  ['/src/ui-engine/**/*.{ts,tsx}', '/src/demo/yafei/**/*.{ts,tsx}', '/src/App.tsx'],
  { query: '?raw', eager: true, import: 'default' }
);

describe('Architecture & Primitive Boundary Invariants', () => {
  it('enforces zero upward imports from ui-engine/ into ui-host/ or demo/', () => {
    const violations: string[] = [];
    for (const [filePath, content] of Object.entries(ALL_SOURCE_RAW)) {
      if (!filePath.startsWith('/src/ui-engine/') || filePath.includes('/__tests__/')) continue;
      if (/(from\s+['"][^'"]*(ui-host|demo\/))|(import\(['"][^'"]*(ui-host|demo\/))/.test(content)) {
        violations.push(filePath);
      }
    }
    expect(violations).toEqual([]);
  });

  it('enforces zero React/DOM framework imports inside framework-free ui-engine/core/', () => {
    const violations: string[] = [];
    for (const [filePath, content] of Object.entries(ALL_SOURCE_RAW)) {
      if (!filePath.startsWith('/src/ui-engine/core/') || filePath.includes('/__tests__/')) continue;
      if (/from\s+['"](react|react-dom)(\/[^'"]*)?['"]/.test(content)) {
        violations.push(filePath);
      }
    }
    expect(violations).toEqual([]);
  });

  it('enforces zero raw lowercase <button> elements inside react/, plugins/calendar/, studio/, demo/yafei/, and App.tsx', () => {
    const violations: string[] = [];
    for (const [filePath, content] of Object.entries(ALL_SOURCE_RAW)) {
      if (filePath.includes('/__tests__/')) continue;
      // Static HTML design references are not React components and cannot use EngineButton.
      if (!filePath.endsWith('.tsx') && filePath !== '/src/App.tsx') continue;
      if (filePath.endsWith('/react/primitives/Button.tsx')) continue;
      const inTarget =
        filePath.startsWith('/src/ui-engine/react/') ||
        filePath.startsWith('/src/ui-engine/plugins/calendar/') ||
        filePath.startsWith('/src/ui-engine/studio/') ||
        filePath.startsWith('/src/demo/yafei/') ||
        filePath === '/src/App.tsx';
      if (!inTarget) continue;
      if (/<button\b/.test(content)) {
        violations.push(filePath);
      }
    }
    expect(violations).toEqual([]);
  });
});
