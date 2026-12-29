import './tokens.css';
import './kit.css';
import './app.css';
import './pages.css';
import './print.css';
import { render } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { Route, StationId } from '../shared/contract';
import { content } from '../content';
import { aboard, freeArea, headerBottom, indexOpen, isStill, sceneStatus } from '../shared/store';
import { setSound, sound, soundOn } from '../shared/sound';
import { goHome, goUp, pendingFocus, route } from '../shared/router';
import { Hotspots } from '../interaction/Hotspots';
import { GUIDE, LOG_TABS, SECTIONS, has, pageTitle } from './nav';
import { Arrow, focusHeading } from './kit';
import { Horizon } from './Horizon';
import { Home } from './pages/Home';
import { CaseStudy, ProjectsPage } from './pages/Projects';
import { LogPage } from './pages/Log';
import { AboutPage } from './pages/About';
import { ResumePage } from './pages/Resume';
import { ContactPage } from './pages/Contact';
import { CloseUp } from './pages/CloseUp';
import { GuidePage } from './pages/Guide';
import { MissingPage } from './pages/Missing';
import { CollectionView } from './pages/Collections';

const goBack = (e: MouseEvent) => { if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; e.preventDefault(); goHome(); };
/** One way out, in one place, on every page. */
function Header() {
  const home = route.value.page === 'home', ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current!, write = () => { headerBottom.value = Math.round(el.getBoundingClientRect().bottom); };
    const ro = new ResizeObserver(write);
    ro.observe(el); write();
    return () => ro.disconnect();
  }, []);
  return (
    <header ref={ref} class="top">
      <a class="skip" href="#view" onClick={(e) => { e.preventDefault(); focusHeading(); }}>Skip to content</a>
      {!home && <a class="btn solid back" href="/" onClick={goBack}><Arrow />Back to cabin</a>}
    </header>
  );
}

/** The same corner on every screen: the menu, and from the cabin the way back outside. */
function Corner() {
  const home = route.value.page === 'home';
  return (
    <div class="corner">
      {home && aboard.value && <button type="button" class="btn" onClick={outside}>View ship</button>}
      <button type="button" id="menu" class="btn" aria-haspopup="dialog" aria-expanded={indexOpen.value} onClick={() => (indexOpen.value = true)}>Menu</button>
    </div>
  );
}

export function ViewSwitch() {
  const still = isStill.value;
  const go = (name: 'still' | 'live') => dispatchEvent(new Event(`cabin:${name}`));
  return (
    <div class="joined" role="group" aria-label="How the cabin is shown">
      <button type="button" class="btn" aria-pressed={!still} onClick={() => still && go('live')}>Cabin view</button>
      <button type="button" class="btn" aria-pressed={still} onClick={() => !still && go('still')}>Still view</button>
    </div>
  );
}

/** back to the opening shot, from anywhere */
function outside() {
  indexOpen.value = false;
  if (route.peek().page !== 'home') goHome();
  aboard.value = false;
}

function MenuSheet() {
  const ref = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const open = indexOpen.value;
  useEffect(() => {
    const d = ref.current!;
    if (open && !d.open) {
      opener.current = document.activeElement as HTMLElement | null;
      d.showModal();
      d.querySelector<HTMLElement>('h2')?.focus();
    } else if (!open && d.open) d.close();
  }, [open]);
  const closed = () => {
    indexOpen.value = false;
    // a chosen link moves focus to the new view; every other way of closing returns it
    if (!leaving.current && opener.current?.isConnected) opener.current.focus();
    leaving.current = false;
  };
  const leaving = useRef(false);
  const onClick = (e: MouseEvent) => {
    const t = e.target as Element;
    if (!t.closest('.menu-in')) { indexOpen.value = false; return; }        // the area beside the menu
    const a = t.closest('a[href]') as HTMLAnchorElement | null;
    if (!a || a.target || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    leaving.current = a.pathname !== location.pathname;
    ref.current!.close();
  };
  const trap = (e: KeyboardEvent) => {
    if (e.key !== 'Tab') return;
    const all = [...ref.current!.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')].filter((x) => x.getClientRects().length);
    const at = all.indexOf(document.activeElement as HTMLElement), last = all.length - 1;
    if (e.shiftKey ? at <= 0 : at === last) { e.preventDefault(); all[e.shiftKey ? last : 0]?.focus(); }
  };
  return (
    <dialog ref={ref} class="menu" aria-labelledby="menu-title" onClose={closed} onClick={onClick} onKeyDown={trap}>
      <div class="horizon open" aria-hidden="true" />
      <div class="menu-in">
        <div class="menu-top">
          <h2 id="menu-title" tabIndex={-1}>Menu</h2>
          <button type="button" class="btn" onClick={() => (indexOpen.value = false)}>Close</button>
        </div>
        <ul class="menu-list">
          {SECTIONS.map((s) => (
            <li key={s.key}><a href={s.href} aria-current={route.value.path === s.href ? 'page' : undefined} aria-label={s.label}><span class="menu-name">{s.label}</span><span class="quiet">{s.note}</span></a></li>
          ))}
        </ul>
        <div class="menu-view">
          <ViewSwitch />
          <button type="button" class="btn" onClick={outside}>View ship</button>
          <button type="button" class="btn" aria-pressed={soundOn.value} onClick={() => { setSound(!soundOn.value); sound('switch'); }}>Sound {soundOn.value ? 'on' : 'off'}</button>
          <p class="quiet">The still view is a picture of the cabin. Every page reads the same in both.</p>
        </div>
      </div>
    </dialog>
  );
}

/** the ship from outside, for the opening */
const SHIP = { wide: '/assets/ship-wide.webp', tall: '/assets/ship-tall.webp' };
const STILLS = { wide: '/assets/still-wide.webp', tall: '/assets/still-tall.webp' };
/** Centre and size of each object in still-wide.webp (1920 x 1080). Update when that picture is rendered again from another place. */
const OBJECTS: Partial<Record<StationId, [x: number, y: number, w: number, h: number]>> = {
  manga: [125, 705, 230, 160], about: [345, 725, 330, 280], guide: [555, 895, 380, 110], projects: [768, 670, 260, 300],
  log: [1037, 883, 220, 120], playlist: [1072, 670, 170, 220], contact: [1335, 840, 290, 130], albums: [1740, 695, 380, 260], tray: [1480, 850, 620, 300],
};
/** Puts the object in the middle of the part the page leaves open. The picture is enlarged only a little, less on dense screens, unless it must be to fill that part. */
function frame(station: StationId): string {
  const W = 1920, H = 1080, [x, y, w, h] = OBJECTS[station] ?? [960, 600, 900, 600];
  const f = freeArea.value, fw = f.w * innerWidth, fh = f.h * innerHeight, head = headerBottom.value;
  const k = Math.max(fw / W, fh / H, Math.min(devicePixelRatio > 1.5 ? 0.8 : 1.15, (fw * 0.8) / w, ((fh - head) * 0.8) / h));
  const keep = (v: number, min: number) => Math.min(0, Math.max(min, v));
  const left = keep(fw / 2 - x * k, fw - W * k), top = keep((fh + head) / 2 - y * k, fh - H * k);
  return `width:${W * k}px;height:${H * k}px;transform:translate(${left}px,${top}px)`;
}
/** Picture of the cabin: a poster while the live one loads, and the whole setting when there is no live one. */
function Backdrop() {
  const status = sceneStatus.value, home = route.value.page === 'home', set = home && !aboard.value ? SHIP : STILLS;
  const show = isStill.value || (status === 'loading' && home);
  // kept for a moment after the live cabin starts so it can fade
  const [mounted, setMounted] = useState(show);
  useEffect(() => {
    if (show) { setMounted(true); return; }
    const t = setTimeout(() => setMounted(false), 700);
    return () => clearTimeout(t);
  }, [show]);
  const [, resized] = useState(0);
  useEffect(() => {
    const on = () => resized((n) => n + 1);
    addEventListener('resize', on);
    return () => removeEventListener('resize', on);
  }, []);
  if (!mounted && !show) return null;
  return (
    <div class={`backdrop at-${route.value.station}${show ? '' : ' leaving'}`} aria-hidden="true">
      {home || route.value.page === 'missing'
        ? <picture key={set.wide}><source media="(max-aspect-ratio: 4/5)" srcset={set.tall} /><img src={set.wide} alt="" /></picture>
        : <img key="near" class="near" src={STILLS.wide} alt="" style={frame(route.value.station)} />}
    </div>
  );
}

function CabinStatus() {
  const s = sceneStatus.value;
  return (
    <div class={`cabin-status${route.value.page === 'home' ? '' : ' in-panel'}`}>
      <p role="status">{s === 'loading' ? 'Cabin loading' : isStill.value ? 'Showing the still version of the cabin' : ''}</p>
      {s === 'failed' && <button type="button" class="btn" onClick={() => dispatchEvent(new Event('cabin:live'))}>Try again</button>}
    </div>
  );
}

function View() {
  const r = route.value;
  switch (r.page) {
    case 'home': return <Home />;
    case 'projects':
      if (!has.projects) break;
      return r.param ? <CaseStudy key={r.param} slug={r.param} /> : <ProjectsPage />;
    case 'log': if (has.log && (!r.param || LOG_TABS.some((t) => t.tab === r.param))) return <LogPage tab={r.param} />; break;
    case 'about': if (has.about) return <AboutPage />; break;
    case 'resume': if (has.resume) return <ResumePage />; break;
    case 'contact': if (has.contact) return <ContactPage />; break;
    case 'albums': case 'manga': case 'playlist':
      if (has[r.page]) return <CollectionView key={r.page} page={r.page} param={r.param} />; break;
    case 'rocky': case 'tray': return <CloseUp rocky={r.page === 'rocky'} />;
    case 'guide': return <GuidePage entries={GUIDE} />;
  }
  return <MissingPage path={r.path} />;
}

/** Finds the control that opened the view we are leaving. Lazy pages may need a few frames to appear. */
function restoreFocus(selector: string, stillHere: () => boolean) {
  let tries = 0;
  const look = () => {
    if (!stillHere()) return;
    let el: HTMLElement | undefined;
    try { el = [...document.querySelectorAll<HTMLElement>(selector)].find((x) => x.getClientRects().length > 0); } catch { tries = 99; }
    if (el) { el.focus(); pendingFocus.value = null; }
    else if (++tries < 40) requestAnimationFrame(look);
    else { pendingFocus.value = null; focusHeading(); }
  };
  requestAnimationFrame(look);
}

function App() {
  const r = route.value;
  const last = useRef<Route | null>(null);
  useEffect(() => {
    document.title = pageTitle(r);
    const was = last.current;
    last.current = r;
    if (!was || was.path === r.path) return;
    const stillHere = () => last.current === r;
    const selector = pendingFocus.peek();
    if (selector) return restoreFocus(selector, stillHere);
    if (r.page === 'log' && was.page === 'log') return;            // focus stays on the tab
    const before = document.activeElement;
    let tries = 0;
    const move = () => {
      if (!stillHere()) return;
      const now = document.activeElement as HTMLElement | null;
      if (now && now !== before && now !== document.body && now.closest('#view')) return;   // the page placed focus itself
      if (document.querySelector('[data-view-heading]')) focusHeading();
      else if (++tries < 40) requestAnimationFrame(move);
    };
    requestAnimationFrame(move);
  }, [r]);

  // the button that brought the visitor aboard is gone: carry on from the name
  const inside = aboard.value, before = useRef(inside);
  useEffect(() => {
    if (before.current !== inside && r.page === 'home' && (document.activeElement === document.body || !document.activeElement)) focusHeading();
    before.current = inside;
  }, [inside]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || indexOpen.value) return;
      const t = e.target as HTMLElement;
      if (t.matches?.('input, textarea')) { t.blur(); return; }
      if (route.value.page === 'home') return;
      goUp();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  return (
    <div class={`shell on-${r.page}${isStill.value ? ' is-still' : ''}`} style={{ '--free-w': `${freeArea.value.w * 100}vw` }}>
      <Backdrop />
      <Hotspots />
      <Horizon open={!/^(home|tray|rocky)$/.test(r.page)} outside={!aboard.value} />
      <Header />
      <Corner />
      <View />
      <CabinStatus />
      <MenuSheet />
    </div>
  );
}

export function mountApp(root: HTMLElement) { render(<App />, root); }
