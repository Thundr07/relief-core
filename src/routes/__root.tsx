import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet, createRootRouteWithContext, useRouter, useRouterState,
  HeadContent, Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { SimulationProvider } from "@/components/relief/SimulationProvider";
import { AppSidebar } from "@/components/relief/AppSidebar";
import { TopBar } from "@/components/relief/TopBar";
import { Toaster } from "@/components/ui/sonner";

function NotFoundComponent() {
  return (
    <div className="grid min-h-screen place-items-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="font-mono text-7xl font-bold text-foreground">404</h1>
        <p className="mt-2 text-sm text-muted-foreground">Route not registered in the Emergency Operations Console.</p>
        <a href="/" className="mt-6 inline-flex rounded-sm bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground">
          Return to Command Center
        </a>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => { reportLovableError(error, { boundary: "tanstack_root_error_component" }); }, [error]);
  return (
    <div className="grid min-h-screen place-items-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">This console panel didn't load</h1>
        <p className="mt-2 text-sm text-muted-foreground">A frontend fault occurred while rendering this module.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button onClick={() => { router.invalidate(); reset(); }}
            className="rounded-sm bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90">
            Retry
          </button>
          <a href="/" className="rounded-sm border border-border px-3 py-1.5 text-sm font-medium hover:bg-accent">Return home</a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "ReliefCore — Intelligent Disaster Response" },
      { name: "description", content: "Emergency Operations Console for coordinated, explainable disaster response." },
      { name: "author", content: "ReliefCore" },
      { property: "og:title", content: "ReliefCore — Intelligent Disaster Response" },
      { property: "og:description", content: "Transforming fragmented emergency intelligence into coordinated, explainable action." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap" },
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark">
      <head><HeadContent /></head>
      <body className="min-h-screen bg-background text-foreground antialiased">
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  const bare = pathname === "/";
  return (
    <QueryClientProvider client={queryClient}>
      <SimulationProvider>
        {bare ? (
          <Outlet />
        ) : (
          <div className="flex h-screen w-full overflow-hidden">
            <AppSidebar />
            <div className="flex min-w-0 flex-1 flex-col">
              <TopBar />
              <main className="flex-1 overflow-y-auto bg-background">
                <Outlet />
              </main>
            </div>
          </div>
        )}
        <Toaster position="top-right" />
      </SimulationProvider>
    </QueryClientProvider>
  );
}
