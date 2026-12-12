import { describe, expect, it } from 'vitest';
import {
  MODULE_REGISTRY,
  getEnabledModules,
  getHomeQuickAccessModules,
  getModuleIcon,
} from './moduleRegistry.js';
import {
  isEmailAllowlistedClient,
  isLocalDevAuthBypass,
  resolveApiBaseUrl,
} from '../config/appConfig.js';
import { buildMediaStreamUrl } from '../services/mega/megaApi.js';

describe('moduleRegistry', () => {
  it('registers all 6 core modules with unique ids and routes', () => {
    const ids = MODULE_REGISTRY.map((m) => m.id);
    const routes = MODULE_REGISTRY.map((m) => m.route);
    expect(ids).toHaveLength(6);
    expect(new Set(ids).size).toBe(6);
    expect(new Set(routes).size).toBe(6);
  });

  it('filters enabled modules and home quick-access cards', () => {
    expect(getEnabledModules().length).toBe(5);
    expect(getEnabledModules().some((m) => m.id === 'mega-cloud')).toBe(false);
    expect(getEnabledModules(['home', 'memories']).map((m) => m.id)).toEqual(['home', 'memories']);
    expect(getHomeQuickAccessModules().some((m) => m.id === 'home')).toBe(false);
    expect(getHomeQuickAccessModules().some((m) => m.id === 'mega-cloud')).toBe(false);
    expect(getHomeQuickAccessModules().length).toBe(4);
  });

  it('falls back to a puzzle icon for unknown future module icons', () => {
    expect(getModuleIcon('NonExistentIcon')).toBeDefined();
  });
});

describe('isEmailAllowlistedClient', () => {
  it('matches allowlisted emails case-insensitively and rejects outsiders', () => {
    const allowlist = ['partner1@example.com', 'partner2@example.com'];
    expect(isEmailAllowlistedClient('PARTNER1@EXAMPLE.COM', allowlist)).toBe(true);
    expect(isEmailAllowlistedClient('stranger@example.com', allowlist)).toBe(false);
    expect(isEmailAllowlistedClient('', allowlist)).toBe(false);
  });

  it('resolves explicit API URL, LAN dev URL, and avoids localhost in production', () => {
    expect(resolveApiBaseUrl('https://api.example.com/api/', null, true)).toBe(
      'https://api.example.com/api'
    );
    expect(resolveApiBaseUrl('http://localhost:4001/api', null, true)).toBe('');
    expect(resolveApiBaseUrl('', { protocol: 'https:', hostname: 'gosh-hidden-hearts.github.io' }, true)).toBe(
      ''
    );
    expect(resolveApiBaseUrl('', { protocol: 'http:', hostname: '192.168.1.42' }, false)).toBe(
      'http://192.168.1.42:4001/api'
    );
    expect(resolveApiBaseUrl('', { protocol: 'https:', hostname: 'gosh-hidden-hearts.github.io' }, false)).toBe(
      'http://localhost:4001/api'
    );
    expect(resolveApiBaseUrl('', { protocol: 'https:', hostname: 'sharanth.vercel.app' }, true, true)).toBe(
      '/api'
    );
    expect(resolveApiBaseUrl('http://localhost:4001/api', null, true, true)).toBe('/api');
    expect(resolveApiBaseUrl('http://localhost:4001/api', null, false, true)).toBe('/api');
    expect(resolveApiBaseUrl('/api/', null, true, false)).toBe('/api');
  });

  it('builds absolute and same-origin relative media stream URLs safely', () => {
    expect(
      buildMediaStreamUrl('/api/mega/stream/n1?token=abc', { preview: true }, '/api')
    ).toBe('/api/mega/stream/n1?token=abc&preview=1');
    expect(
      buildMediaStreamUrl('/api/mega/stream/n1?token=abc', { download: true }, 'https://api.example.com/api')
    ).toBe('https://api.example.com/api/mega/stream/n1?token=abc&download=1');
    expect(buildMediaStreamUrl('/api/mega/stream/n1?token=abc', {}, '')).toBe('');
  });

  it('enables auto-login bypass exclusively on localhost development and disables it in production or Vercel', () => {
    expect(
      isLocalDevAuthBypass({
        isDev: true,
        isProd: false,
        mode: 'development',
        isVercelBuild: false,
        loc: { hostname: 'localhost' },
        hasManualSignOut: false,
      })
    ).toBe(true);

    expect(
      isLocalDevAuthBypass({
        isDev: false,
        isProd: true,
        mode: 'production',
        isVercelBuild: false,
        loc: { hostname: 'gosh-hidden-hearts.github.io' },
        hasManualSignOut: false,
      })
    ).toBe(false);

    expect(
      isLocalDevAuthBypass({
        isDev: false,
        isProd: true,
        mode: 'production',
        isVercelBuild: true,
        loc: { hostname: 'sharanth.vercel.app' },
        hasManualSignOut: false,
      })
    ).toBe(false);

    expect(
      isLocalDevAuthBypass({
        isDev: true,
        isProd: false,
        mode: 'development',
        isVercelBuild: false,
        loc: { hostname: 'localhost' },
        hasManualSignOut: true,
      })
    ).toBe(false);
  });
});
