import { lazy } from 'react';
import {
  Cloud,
  HeartHandshake,
  Images,
  LockKeyhole,
  MessageCircleHeart,
  Puzzle,
  Sparkles,
} from 'lucide-react';
import { homeManifest } from '../modules/home/config/moduleManifest.js';
import { safetyLockerManifest } from '../modules/safety-locker/config/moduleManifest.js';
import { memoriesManifest } from '../modules/memories/config/moduleManifest.js';
import { megaCloudManifest } from '../modules/mega-cloud/config/moduleManifest.js';
import { privateChatManifest } from '../modules/private-chat/config/moduleManifest.js';
import { quotesManifest } from '../modules/quotes/config/moduleManifest.js';

const ICON_MAP = {
  Sparkles,
  LockKeyhole,
  Images,
  Cloud,
  MessageCircleHeart,
  HeartHandshake,
  Puzzle,
};

/**
 * Central extensible module registry.
 * Future modules only need to export a manifest and register an entry below.
 */
export const MODULE_REGISTRY = [
  {
    ...homeManifest,
    loadComponent: () => import('../modules/home/index.jsx'),
  },
  {
    ...safetyLockerManifest,
    loadComponent: () => import('../modules/safety-locker/index.jsx'),
  },
  {
    ...memoriesManifest,
    loadComponent: () => import('../modules/memories/index.jsx'),
  },
  {
    ...megaCloudManifest,
    loadComponent: () => import('../modules/mega-cloud/index.jsx'),
  },
  {
    ...privateChatManifest,
    loadComponent: () => import('../modules/private-chat/index.jsx'),
  },
  {
    ...quotesManifest,
    loadComponent: () => import('../modules/quotes/index.jsx'),
  },
].sort((a, b) => a.order - b.order);

export function getModuleIcon(iconName) {
  return ICON_MAP[iconName] || Puzzle;
}

export function getEnabledModules(enabledIds = null) {
  return MODULE_REGISTRY.filter((mod) => {
    if (Array.isArray(enabledIds)) {
      return enabledIds.includes(mod.id);
    }
    return mod.enabledByDefault !== false;
  });
}

export function getHomeQuickAccessModules(enabledIds = null) {
  return getEnabledModules(enabledIds).filter((mod) => mod.showOnHome);
}

export function buildLazyModuleMap(modules = MODULE_REGISTRY) {
  return modules.reduce((acc, mod) => {
    acc[mod.id] = lazy(mod.loadComponent);
    return acc;
  }, {});
}
