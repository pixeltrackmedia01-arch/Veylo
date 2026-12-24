"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { onNavigationAnnounced, opensNewPage } from "@/lib/navigation-loading";

/** Stop showing the loader if a page never arrives (offline, cancelled, redirected back here). */
const GIVE_UP_MS = 20_000;

/**
 * Site-wide page loader: a car on a moving road plus a progress bar, shown from
 * the click on a link until the next page is on screen. It fades in after a
 * short delay (globals.css), so pages that open at once show nothing.
 *
 * Used instead of loading.tsx on public pages: those stream a 200 response
 * before the page can answer 404 or redirect, which misleads search engines.
 */
export function NavigationLoader() {
  return (
    <Suspense fallback={null}>
      <Loader />
    </Suspense>
  );
}

function Loader() {
  const page = `${usePathname()}?${useSearchParams()}`;
  const [shownFor, setShownFor] = useState(page);
  const [loading, setLoading] = useState(false);

  // The new page is on screen: stop.
  if (page !== shownFor) {
    setShownFor(page);
    setLoading(false);
  }

  useEffect(() => {
    const start = () => setLoading(true);
    const stop = () => setLoading(false);

    function onClick(e: MouseEvent) {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const target = e.target instanceof Element ? e.target : null;
      const link = target?.closest<HTMLAnchorElement>("a[href]");
      if (!target || !link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
      // Buttons inside a linked card (save, compare) do their own thing.
      const button = target.closest("button");
      if (button && link.contains(button)) return;
      if (opensNewPage(link.href, window.location.href)) start();
    }

    // Capture, so a component that stops the event cannot hide the click.
    document.addEventListener("click", onClick, true);
    // Restored from the browser's back/forward cache: the old loader must not linger.
    window.addEventListener("pageshow", stop);
    const off = onNavigationAnnounced(start);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("pageshow", stop);
      off();
    };
  }, []);

  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => setLoading(false), GIVE_UP_MS);
    return () => clearTimeout(timer);
  }, [loading]);

  return (
    <div role="status" className="pointer-events-none">
      {loading ? (
        <div className="nav-loader fixed inset-0 z-[90]">
          <div className="nav-loader-bar absolute inset-x-0 top-0 h-1 origin-left bg-amber-400" aria-hidden="true" />
          <div className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-2 rounded-2xl border bg-white px-8 py-5 shadow-xl">
            <CarOnRoad />
            <span className="text-sm font-semibold text-ink">Loading…</span>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Wheel({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 46)`}>
      <circle r="9" className="fill-ink" />
      <g className="nav-loader-wheel">
        <circle r="5.5" fill="#e2e8f0" />
        <path d="M0-5.5V5.5M-5.5 0H5.5M-3.9-3.9 3.9 3.9M-3.9 3.9 3.9-3.9" stroke="#64748b" strokeWidth="1.2" />
      </g>
    </g>
  );
}

function CarOnRoad() {
  return (
    <svg viewBox="0 0 120 64" className="h-16 w-30 overflow-hidden" aria-hidden="true">
      <g className="nav-loader-body">
        <path d="M12 46V34c0-4 3-6 7-7l12-2 12-11c3-3 6-4 10-4h20c4 0 7 1 10 4l11 11 12 3c4 1 6 4 6 8v10Z" className="fill-primary" />
        <path d="M37 25l9-8c2-2 4-3 7-3h7v11ZM64 14h9c3 0 5 1 7 3l8 8H64Z" fill="#1f2937" />
        <rect x="105" y="32" width="6" height="4" rx="2" fill="#fef3c7" />
      </g>
      <Wheel x={34} />
      <Wheel x={90} />
      <path d="M-24 59H144" className="nav-loader-road" stroke="#94a3b8" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="14 10" />
    </svg>
  );
}
