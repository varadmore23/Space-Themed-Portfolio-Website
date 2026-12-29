/** Path router with predictable Back, Escape and focus return. Owner: integration lead. */
import { signal } from '@preact/signals';
import type { Route, StationId } from './contract';
import { visited } from './store';

const PAGES: Record<string, StationId> = {
  '': 'cabin', projects: 'projects', log: 'log', about: 'about', resume: 'about',
  albums: 'albums', manga: 'manga', playlist: 'playlist', contact: 'contact', rocky: 'rocky', tray: 'tray', guide: 'guide',
};
export function parse(pathname: string): Route {
  const [page = '', param] = pathname.replace(/^\/+|\/+$/g, '').split('/');
  const station = PAGES[page];
  if (!station) return { path: pathname, station: 'cabin', page: 'missing' };
  return { path: pathname, station, page: page || 'home', param: param ? decodeURIComponent(param) : undefined };
}
export const route = signal<Route>(parse(location.pathname));

interface HState { depth: number; from?: string; focus?: string }
const st = (): HState => (history.state as HState | null) ?? { depth: 0 };
if (!history.state) history.replaceState({ depth: 0 } satisfies HState, '');

/** CSS selector that finds the opener again after a view is closed */
function focusKey(): string | undefined {
  const el = document.activeElement as HTMLElement | null;
  if (!el || el === document.body) return;
  if (el.id) return `#${CSS.escape(el.id)}`;
  if (el.dataset.focusKey) return `[data-focus-key="${CSS.escape(el.dataset.focusKey)}"]`;
  const href = el.getAttribute('href');
  return href ? `a[href="${CSS.escape(href)}"]` : undefined;
}
/** selector to focus once the next view has rendered; UI consumes and clears it */
export const pendingFocus = signal<string | null>(null);

export function navigate(path: string, opts: { replace?: boolean } = {}) {
  if (path === location.pathname) return;
  if (opts.replace) history.replaceState({ ...st() }, '', path);
  else {
    history.replaceState({ ...st(), focus: focusKey() }, '');
    history.pushState({ depth: st().depth + 1, from: location.pathname } satisfies HState, '', path);
  }
  pendingFocus.value = null;
  apply();
}
export function parentOf(r: Route): string {
  if (r.param && ['projects', 'albums', 'manga'].includes(r.page)) return `/${r.page}`;
  return '/';
}
/** Escape / close: go back if the parent is the previous entry, otherwise replace. Never adds an entry. */
export function goTo(path: string) {
  const s = st();
  if (s.depth > 0 && s.from === path) history.back();
  else navigate(path, { replace: true });
}
export const goUp = () => goTo(parentOf(route.value));
export const goHome = () => goTo('/');

function apply() {
  const r = parse(location.pathname);
  if (r.station !== 'cabin') visited.value = new Set([...visited.value, r.station]);
  route.value = r;
}
addEventListener('popstate', () => { pendingFocus.value = st().focus ?? null; apply(); });

/** Plain left clicks on internal links become client navigation; everything else stays native. */
document.addEventListener('click', (e) => {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = (e.target as Element).closest?.('a[href]') as HTMLAnchorElement | null;
  if (!a || a.target || a.hasAttribute('download') || a.origin !== location.origin || a.dataset.native !== undefined) return;
  if (a.hash && a.pathname === location.pathname) return;
  e.preventDefault();
  navigate(a.pathname);
});
apply();
