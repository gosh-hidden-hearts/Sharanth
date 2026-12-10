// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { normalizeRouterBasename, router } from './router.jsx';

describe('GitHub Pages router basename configuration', () => {
  it('normalizes trailing slashes safely for /Sharanth/ and root base paths', () => {
    expect(normalizeRouterBasename('/Sharanth/')).toBe('/Sharanth');
    expect(normalizeRouterBasename('/Sharanth')).toBe('/Sharanth');
    expect(normalizeRouterBasename('Sharanth/')).toBe('/Sharanth');
    expect(normalizeRouterBasename('/')).toBe('/');
    expect(normalizeRouterBasename('')).toBe('/');
  });

  it('configures the browser router with the normalized Vite BASE_URL', () => {
    expect(router.basename).toBe('/Sharanth');
  });
});
