import React from 'react';
import {
  createBrowserRouter,
  createHashRouter,
  createMemoryRouter,
  isRouteErrorResponse,
  Link,
  NavLink,
  Outlet,
  redirect,
  RouterProvider,
  ScrollRestoration,
  useLocation,
  useMatches,
  useNavigate,
  useNavigation,
  useRouteError,
  type DataRouter,
  type InitialEntry,
  type LoaderFunction,
  type NavigateOptions,
  type RouteObject,
  type To,
} from 'react-router-dom';

/** Route metadata consumed by shell navigation, breadcrumbs, page titles and access guards. */
export interface EngineRouteHandle {
  title?: string;
  navItemId?: string;
  breadcrumb?: string | ((params: Record<string, string | undefined>) => string);
  permissions?: readonly string[];
  [key: string]: unknown;
}

export type EngineRouteObject = RouteObject & {
  handle?: EngineRouteHandle;
  children?: EngineRouteObject[];
};

export type EngineRouterStrategy = 'browser' | 'hash' | 'memory';

export interface EngineRouterOptions {
  /** Use hash URLs for static hosts such as GitHub Pages; browser history requires host rewrites. */
  strategy?: EngineRouterStrategy;
  basename?: string;
  initialEntries?: InitialEntry[];
  initialIndex?: number;
}

/** Creates a stable React Router data router from the engine's typed route tree. */
export function createEngineRouter(
  routes: EngineRouteObject[],
  options: EngineRouterOptions = {}
): DataRouter {
  const strategy = options.strategy ?? 'browser';
  if (strategy === 'memory') {
    return createMemoryRouter(routes, {
      initialEntries: options.initialEntries,
      initialIndex: options.initialIndex,
    });
  }
  const routerOptions = { basename: options.basename };
  return strategy === 'hash'
    ? createHashRouter(routes, routerOptions)
    : createBrowserRouter(routes, routerOptions);
}

export interface EngineRouterProviderProps { router: DataRouter; }

export const EngineRouterProvider: React.FC<EngineRouterProviderProps> = ({ router }) => <RouterProvider router={router} />;

export type EngineLinkProps = React.ComponentProps<typeof Link>;
export const EngineLink: React.FC<EngineLinkProps> = (props) => <Link {...props} />;

export type EngineNavLinkProps = React.ComponentProps<typeof NavLink>;
export const EngineNavLink: React.FC<EngineNavLinkProps> = (props) => <NavLink {...props} />;

export function useEngineNavigate() {
  return useNavigate();
}

export interface EngineRouteMatch {
  id: string;
  pathname: string;
  params: Record<string, string | undefined>;
  handle?: EngineRouteHandle;
}

/** Provides normalized, typed route metadata for page headers, shell links and breadcrumbs. */
export function useEngineRouteState() {
  const location = useLocation();
  const matches = useMatches() as EngineRouteMatch[];
  const navigation = useNavigation();
  const activeMatch = [...matches].reverse().find((match) => match.handle);
  const breadcrumbs = matches.flatMap((match) => {
    const value = match.handle?.breadcrumb;
    const label = typeof value === 'function' ? value(match.params) : value;
    return label ? [{ id: match.id, label, pathname: match.pathname }] : [];
  });

  return {
    pathname: location.pathname,
    search: location.search,
    hash: location.hash,
    matches,
    activeMatch,
    breadcrumbs,
    navigationState: navigation.state,
    isNavigating: navigation.state !== 'idle',
  };
}

/** A default route error view that avoids leaking loader/action exception details to end users. */
export const EngineRouteErrorBoundary: React.FC = () => {
  const error = useRouteError();
  const routeError = getEngineRouteError(error);
  return (
    <main className="min-h-[50vh] flex items-center justify-center p-6" data-uie-root>
      <section className="w-full max-w-lg space-y-4 rounded-[var(--uie-radius-lg)] border border-[var(--uie-border-default)] bg-[var(--uie-bg-surface)] p-6 shadow-[var(--uie-shadow-sm)]">
        <p className="text-xs font-semibold text-[var(--uie-danger)]">Page unavailable</p>
        <h1 className="text-xl font-semibold text-[var(--uie-text-primary)]">This page could not be opened.</h1>
        <p className="text-sm text-[var(--uie-text-secondary)]">Return to the workspace and try again.</p>
        <EngineLink to="/" className="inline-flex min-h-11 items-center rounded-[var(--uie-radius-sm)] bg-[var(--uie-accent-primary)] px-4 text-sm font-semibold text-[var(--uie-on-accent)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--uie-accent-primary)]">
          Go to workspace
        </EngineLink>
        <span className="sr-only">Error status: {routeError.status}</span>
      </section>
    </main>
  );
};

/** Returns a loader guard reusable across authenticated and permission-scoped route trees. */
export function createEngineRouteGuard(
  authorize: (args: Parameters<LoaderFunction>[0]) => boolean | Promise<boolean>,
  redirectTo = '/login'
): LoaderFunction {
  return async (args) => {
    if (await authorize(args)) return null;
    const url = new URL(args.request.url);
    const returnTo = `${url.pathname}${url.search}`;
    throw redirect(`${redirectTo}?returnTo=${encodeURIComponent(returnTo)}`);
  };
}

/** Creates a typed navigation callback without coupling screens to router internals. */
export function createEngineNavigation(navigate: ReturnType<typeof useNavigate>) {
  return (to: To | number, options?: NavigateOptions) => {
    if (typeof to === 'number') navigate(to);
    else navigate(to, options);
  };
}

export const EngineRouteOutlet: React.FC = () => <Outlet />;
export const EngineScrollRestoration: React.FC = () => <ScrollRestoration />;

/** Resolve route errors to a safe, readable status for hosts that need custom error UIs. */
export function getEngineRouteError(error: unknown): { status: number; message: string } {
  if (isRouteErrorResponse(error)) {
    return { status: error.status, message: typeof error.data === 'string' ? error.data : error.statusText };
  }
  if (error instanceof Error) return { status: 500, message: error.message };
  return { status: 500, message: 'Unknown route error' };
}
