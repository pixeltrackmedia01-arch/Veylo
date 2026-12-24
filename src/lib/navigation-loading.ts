/** Fired by code that changes page without a link click (e.g. the header search). */
const NAVIGATION_EVENT = "app:navigation-start";

/** Path and query identify a page; the #hash only scrolls within it. */
export function pageKey(url: URL) {
  return `${url.pathname}?${url.searchParams.toString()}`;
}

/**
 * Whether following `href` from `current` opens another page of this site.
 * Hash links, other sites, mailto:/tel: links and API downloads do not.
 */
export function opensNewPage(href: string, current: string) {
  let to: URL;
  const from = new URL(current);
  try {
    to = new URL(href, from);
  } catch {
    return false;
  }
  if (to.origin !== from.origin || to.pathname.startsWith("/api/")) return false;
  return pageKey(to) !== pageKey(from);
}

/** Show the page loader for a router.push() to `href`. */
export function announceNavigation(href: string) {
  if (opensNewPage(href, window.location.href)) window.dispatchEvent(new Event(NAVIGATION_EVENT));
}

export function onNavigationAnnounced(listener: () => void) {
  window.addEventListener(NAVIGATION_EVENT, listener);
  return () => window.removeEventListener(NAVIGATION_EVENT, listener);
}
