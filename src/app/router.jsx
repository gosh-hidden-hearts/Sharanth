import { Suspense } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppLayout } from '../layouts/AppLayout.jsx';
import { buildLazyModuleMap, getEnabledModules } from './moduleRegistry.js';
import NotFoundPage from '../pages/NotFoundPage.jsx';

const enabledModules = getEnabledModules();
const lazyModules = buildLazyModuleMap(enabledModules);
const HomeDashboardComponent = lazyModules.home;

function ModuleSuspense({ children }) {
  return (
    <Suspense
      fallback={
        <div className="glass-card" style={{ padding: '1.5rem', color: 'var(--text-secondary)' }}>
          Loading module...
        </div>
      }
    >
      {children}
    </Suspense>
  );
}

export function normalizeRouterBasename(baseUrl = '/') {
  const raw = String(baseUrl || '/').trim();
  if (!raw || raw === '/') return '/';
  const withLeadingSlash = raw.startsWith('/') ? raw : `/${raw}`;
  return withLeadingSlash.endsWith('/') ? withLeadingSlash.slice(0, -1) : withLeadingSlash;
}

export const router = createBrowserRouter(
  [
    {
      path: '/login',
      element: <Navigate to="/" replace />,
    },
    {
      path: '/',
      element: <AppLayout />,
      children: [
        ...enabledModules.map((mod) => {
          const Component = lazyModules[mod.id];
          const moduleElement = (
            <ModuleSuspense>
              <Component />
            </ModuleSuspense>
          );
          return mod.route === '/'
            ? {
                index: true,
                element: moduleElement,
              }
            : {
                path: mod.route.replace(/^\//, ''),
                element: moduleElement,
              };
        }),
        ...(HomeDashboardComponent
          ? [
              {
                path: 'admin',
                element: (
                  <ModuleSuspense>
                    <HomeDashboardComponent />
                  </ModuleSuspense>
                ),
              },
            ]
          : []),
        {
          path: '*',
          element: <NotFoundPage />,
        },
      ],
    },
  ],
  {
    basename: normalizeRouterBasename(import.meta.env.BASE_URL),
  }
);
