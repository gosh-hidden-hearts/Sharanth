import { Suspense } from 'react';
import { createBrowserRouter } from 'react-router-dom';
import { AppLayout } from '../layouts/AppLayout.jsx';
import { ProtectedRoute } from '../components/ProtectedRoute.jsx';
import { AdminRoute } from '../components/AdminRoute.jsx';
import { buildLazyModuleMap, getEnabledModules } from './moduleRegistry.js';
import LoginPage from '../pages/LoginPage.jsx';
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
      element: <LoginPage />,
    },
    {
      path: '/',
      element: (
        <ProtectedRoute>
          <AppLayout />
        </ProtectedRoute>
      ),
      children: [
        ...enabledModules.map((mod) => {
          const Component = lazyModules[mod.id];
          const protectedElement = (
            <AdminRoute>
              <ModuleSuspense>
                <Component />
              </ModuleSuspense>
            </AdminRoute>
          );
          return mod.route === '/'
            ? {
                index: true,
                element: protectedElement,
              }
            : {
                path: mod.route.replace(/^\//, ''),
                element: protectedElement,
              };
        }),
        ...(HomeDashboardComponent
          ? [
              {
                path: 'admin',
                element: (
                  <AdminRoute>
                    <ModuleSuspense>
                      <HomeDashboardComponent />
                    </ModuleSuspense>
                  </AdminRoute>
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
