/** Shared pieces for every reading view. Import `./tokens.css` first (App.tsx does). */
import { copied, copyText } from '../shared/copy';
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { freeArea } from '../shared/store';
import { goTo, navigate } from '../shared/router';
import './kit.css';

/** Small "Sample" mark. Pass the item's own flag: `<SampleTag when={album.sample} />`. With no prop it always shows. */
export function SampleTag(props: { when?: boolean }) {
  // an item with no flag is not a sample; only a tag written without the prop always shows
  return (!('when' in props) || props.when) ? <span class="sample-tag">Sample</span> : null;
}

/** Moves keyboard focus and the screen reader to the heading of the open view. */
export function focusHeading(root: ParentNode = document) {
  const h = root.querySelector<HTMLElement>('[data-view-heading]');
  h?.focus({ preventScroll: true });
}

const FULL = { x: 0, y: 0, w: 1, h: 1 };
/** Writes the part of the viewport that `el` leaves uncovered to `freeArea`, and keeps it current. */
export function useFreeArea(ref: { current: HTMLElement | null }) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const write = () => {
      // offset* ignores the entrance transform, so the camera gets the resting place at once
      const vw = innerWidth, vh = innerHeight, left = el.offsetLeft, top = el.offsetTop + ((el.firstElementChild as HTMLElement | null)?.offsetTop ?? 0);
      freeArea.value = left > vw * 0.05 ? { x: 0, y: 0, w: left / vw, h: 1 } : { x: 0, y: 0, w: 1, h: Math.max(0.1, top / vh) };
    };
    write();
    const ro = new ResizeObserver(write);
    ro.observe(el); ro.observe(document.documentElement);
    return () => { ro.disconnect(); freeArea.value = FULL; };
  }, []);
}

/** drawn, not typed, so it keeps its weight beside any label */
export const Arrow = ({ to = 'left' }: { to?: 'left' | 'right' }) => (
  <svg class="arrow" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d={to === 'left' ? 'M14 8H2.6M7 3.2 2.2 8 7 12.8' : 'M2 8h11.4M9 3.2 13.8 8 9 12.8'} fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" /></svg>
);

const plain = (e: MouseEvent) => !(e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey);
export interface Neighbour { href: string; title: string }
/** id of the arrow that was used, kept while the next item is drawn */
let used: string | null = null;
/**
 * First row of every item page: up to its list, and to its neighbours. Neighbours replace the history entry, so Back
 * still leaves in one step, and the arrow that was used keeps the focus.
 */
export function Crumbs({ all, prev, next, children }: { all: { href: string; label: string }; prev?: Neighbour; next?: Neighbour; children?: ComponentChildren }) {
  useLayoutEffect(() => {
    document.querySelector('[data-panel]')?.scrollTo(0, 0);
    const id = used;
    used = null;
    if (!id) return;
    // the app moves focus to the heading of a new page; after a step the arrow keeps it
    (document.activeElement as HTMLElement | null)?.blur();
    requestAnimationFrame(() => document.getElementById(id)?.focus({ preventScroll: true }));
  }, [prev?.href, next?.href]);
  const step = (id: string, to: Neighbour, side: 'left' | 'right', label: string) => (
    <a id={id} class="btn round" href={to.href} aria-label={`${label}: ${to.title}`} title={to.title}
      onClick={(e) => { if (!plain(e)) return; e.preventDefault(); used = id; navigate(to.href, { replace: true }); }}><Arrow to={side} /></a>
  );
  return (
    <nav class="crumbs" aria-label="Around this page">
      {children}
      <a class="btn" href={all.href} onClick={(e) => { if (!plain(e)) return; e.preventDefault(); goTo(all.href); }}>{all.label}</a>
      {prev && next && prev.href !== next.href && <span class="crumbs-step">{step('step-prev', prev, 'left', 'Previous')}{step('step-next', next, 'right', 'Next')}</span>}
    </nav>
  );
}

/** One dot for each thing in a list, with the open one marked. The words beside it say the same. */
export function Dots({ n, at, of }: { n: number; at?: number; of: string }) {
  return (
    <p class="dots">
      <span class="dots-row" aria-hidden="true">{Array.from({ length: n }, (_, i) => <i key={i} class={i === at ? 'on' : ''} />)}</span>
      <span class="quiet">{at === undefined ? `${n} ${of}` : `${at + 1} of ${n}`}</span>
    </p>
  );
}

export interface PanelProps {
  title: string;
  /** a long read: on a phone the whole page scrolls over the picture */
  long?: boolean;
  /** first row, see Crumbs */
  crumbs?: ComponentChildren;
  /** under the title, see Dots */
  dots?: ComponentChildren;
  sample?: boolean;
  class?: string;
  children: ComponentChildren;
}
/** The one reading page: same place, width, ground, title and first row for every section. */
export function Panel({ title, long, crumbs, dots, sample, class: cls = '', children }: PanelProps) {
  const ref = useRef<HTMLElement>(null);
  useFreeArea(ref);
  const onScroll = () => { const el = ref.current!; el.toggleAttribute('data-scrolled', el.scrollTop > 4); };
  return (
    <main id="view" ref={ref} class={`panel${long ? ' long' : ''} ${cls}`} data-panel onScroll={onScroll}>
      <div class="panel-in">
        {!crumbs && <div class="panel-cap" aria-hidden="true" />}
        {crumbs}
        <div class="panel-head">
          <h1 data-view-heading tabIndex={-1}>{title}{sample && <> <SampleTag /></>}</h1>
          {dots}
        </div>
        {children}
      </div>
    </main>
  );
}

/** Copies text; when the clipboard is blocked it selects the text named by `selectId` and says so. `name` is what the radio's display calls it. */
export function CopyButton({ text, label = 'Copy', name = label, selectId, class: cls = 'btn' }: { text: string; label?: string; name?: string; selectId?: string; class?: string }) {
  const last = copied.value, mine = last?.text === text ? last : null;
  const [shown, show] = useState(0);
  useEffect(() => {
    if (!mine?.ok) return;
    const t = setTimeout(() => show(mine.n), 4000);
    return () => clearTimeout(t);
  }, [mine?.n]);
  // a message from before this page opened is old news
  const [since] = useState(() => copied.peek()?.n ?? 0);
  const fresh = mine && mine.n > since;
  return (
    <span class="copy">
      <button type="button" class={cls} onClick={() => void copyText(text, name, selectId)}>{label}</button>
      <span role="status" class="copy-status">
        {!fresh ? '' : !mine.ok ? `Your browser blocked copying. ${selectId ? 'The text is selected: press Ctrl or Cmd and C.' : text}` : mine.n > shown ? 'Copied' : ''}
      </span>
    </span>
  );
}

/** An image that reserves its space and falls back to its description if the file is missing. */
export function Picture({ src, alt, width = 1600, height = 1000, eager, class: cls = '', ...rest }:
  { src: string; alt: string; width?: number; height?: number; eager?: boolean; class?: string } & { id?: string; style?: string | Record<string, string | number>; draggable?: boolean }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  if (failed) return <div class={`picture-missing ${cls}`} style={{ aspectRatio: `${width} / ${height}` }}><p>{alt}</p></div>;
  return <img {...rest} class={cls} src={src} alt={alt} width={width} height={height} loading={eager ? 'eager' : 'lazy'} decoding="async" onError={() => setFailed(true)} />;
}
