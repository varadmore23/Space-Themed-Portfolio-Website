/** Playlist, albums and manga as readable pages. Everything here is complete without the 3D cabin. */
import { useEffect, useLayoutEffect, useRef } from 'preact/hooks';
import type { Album, Manga, Playlist, SiteContent } from '../shared/contract';
import { albumFocus, albumView, isStill, mangaFocus, mangaHover, mangaView, playlistReturn, recordAngle, webbFolded, type AlbumView, type MangaView } from '../shared/store';
import { goTo, pendingFocus, route } from '../shared/router';
import { CopyButton, Crumbs, Dots, Panel, Picture, SampleTag } from '../ui/kit';
import { fontsReady } from './art';
import { drawBack, drawFront, drawLabel } from './covers';
import { drawPressing } from './pressing';
import { drawMangaSide, sizeOf } from './jackets';
import './collections.css';

type PageProps = { content: SiteContent; param?: string };
const albumHref = (id: string) => `/albums/${encodeURIComponent(id)}`;
const mangaHref = (id: string) => `/manga/${encodeURIComponent(id)}`;
const rowId = (i: number) => `find-${i + 1}`;
const panel = () => document.querySelector<HTMLElement>('[data-panel]');

/** Artwork drawn to a canvas at the size it is shown, sharp on dense screens. */
function Drawn({ label, w, h, draw, deps, class: cls = '' }: { label?: string; w: number; h: number; draw: (el: HTMLCanvasElement) => void | Promise<void>; deps: unknown[]; class?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let on = true;
    const k = Math.min(2, Math.max(1, devicePixelRatio));
    void fontsReady().then(async () => {
      if (!on || !ref.current) return;
      // drawn aside first, so a quick change of album never shows half a sleeve
      const next = document.createElement('canvas');
      next.width = Math.round(w * k); next.height = Math.round(h * k);
      await draw(next);
      const el = ref.current;
      if (!on || !el) return;
      el.width = next.width; el.height = next.height;
      el.getContext('2d')!.drawImage(next, 0, 0);
    });
    return () => { on = false; };
  }, deps);
  const a11y = label ? { role: 'img' as const, 'aria-label': label } : { 'aria-hidden': true };
  return <canvas ref={ref} width={Math.round(w)} height={Math.round(h)} class={`drawn ${cls}`} style={{ aspectRatio: `${w} / ${h}` }} {...a11y} />;
}

/* ---------- playlist ---------- */

/** Remembers the row and scroll position, then follows the link to the sleeve. */
const leaveFor = (index: number) => () => { playlistReturn.value = { index, scrollTop: panel()?.scrollTop ?? 0 }; };

function backToPlaylist(e: MouseEvent) {
  if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  const back = playlistReturn.peek();
  goTo('/playlist');
  if (back) pendingFocus.value = `#${rowId(back.index)}`;
}

function PlaylistCover({ playlist }: { playlist: Playlist }) {
  return playlist.coverPath ? <Picture class="pl-cover" src={playlist.coverPath} alt={`Cover of the playlist ${playlist.title}`} width={1000} height={1000} eager /> : null;
}

export function PlaylistPage({ content }: PageProps) {
  const p = content.playlist;
  const shelf = new Map(content.albums.map((a) => [a.id, a]));
  useLayoutEffect(() => {
    const back = playlistReturn.peek();
    if (!back) return;
    const el = panel(), row = document.getElementById(rowId(back.index));
    if (el) el.scrollTop = Math.max(0, back.scrollTop);
    if (row && back.scrollTop < 0) row.scrollIntoView({ block: 'center' });
    row?.focus({ preventScroll: true });
    // the app looks here after the view changes; the same row whichever way the visitor came back
    pendingFocus.value = `#${rowId(back.index)}`;
    playlistReturn.value = null;
  }, []);
  if (!p) return <Panel title="Playlist"><p>There is no playlist yet.</p></Panel>;
  return (
    <Panel title="Playlist" class="playlist" dots={<Dots n={p.tracks.length} of={p.tracks.length === 1 ? 'song' : 'songs'} />}>
      <header class="pl-head">
        <PlaylistCover playlist={p} />
        <div class="pl-title">
          <p class="pl-name">{p.title} <SampleTag when={!!p.sample} /></p>
          {p.description && <p class="pl-desc">{p.description}</p>}
          {p.appleMusicUrl && (
            <p class="pl-link">
              <a class="btn" href={p.appleMusicUrl} target="_blank" rel="noopener noreferrer">View on Apple Music ↗</a>
              <CopyButton text={p.appleMusicUrl} label="Copy link" name="Playlist" />
            </p>
          )}
        </div>
      </header>
      {!isStill.value && (
        <p class="pl-webb">
          <button type="button" class="btn" onClick={() => (webbFolded.value = !webbFolded.value)}>{webbFolded.value ? 'Unfold telescope' : 'Fold telescope'}</button>
          <span class="quiet">Drag it to turn it.</span>
        </p>
      )}
      <ol class="tracks" aria-label="Tracks">
        {p.tracks.map((t, i) => {
          const album = t.vinylId ? shelf.get(t.vinylId) : undefined;
          return (
            <li key={i}>
              <span class="track-n" aria-hidden="true">{i + 1}</span>
              <span class="track-name">{t.title}</span>
              {t.artist && <span class="track-by">{t.artist}</span>}
              {album && (
                <a id={rowId(i)} class="btn find" href={albumHref(album.id)} onClick={leaveFor(i)} aria-label={`Find on shelf: ${album.title}`}>Find on shelf</a>
              )}
            </li>
          );
        })}
      </ol>
    </Panel>
  );
}

/* ---------- albums ---------- */
const VIEWS: { id: AlbumView; label: string }[] = [{ id: 'front', label: 'Front' }, { id: 'back', label: 'Back' }, { id: 'record', label: 'Record' }];
const TURN = Math.PI / 4;

/** Drawing of the sleeve and record for visitors without the live cabin. */
function SleeveFigure({ album, index }: { album: Album; index: number }) {
  const view = albumView.value;
  return (
    <div class={`sleeve-figure is-${view}`}>
      {view === 'record' && (
        <div class="disc" style={{ transform: `rotate(${-recordAngle.value}rad)` }}>
          <Drawn class="disc-face" w={440} h={440} draw={(el) => drawPressing(el, album)} deps={[album.id]} />
          <Drawn class="disc-label" label={`Record label of ${album.title}`} w={240} h={240} draw={(el) => drawLabel(el, album)} deps={[album.id]} />
        </div>
      )}
      <Drawn
        class="sleeve-face" w={460} h={460} deps={[album.id, view === 'back']}
        label={view === 'back' ? `Back cover of ${album.title}` : `Front cover of ${album.title} by ${album.artist}`}
        draw={(el) => (view === 'back' ? drawBack(el, album, index) : drawFront(el, album, index))}
      />
    </div>
  );
}

const BackToList = () => (playlistReturn.value ? <a id="back-to-playlist" class="btn solid" href="/playlist" onClick={backToPlaylist}>Back to playlist</a> : null);

export function AlbumsPage({ content, param }: PageProps) {
  const { albums, playlist } = content;
  const index = albums.findIndex((a) => a.id === param), album = albums[index];

  useLayoutEffect(() => {
    albumView.value = 'front';
    recordAngle.value = 0;
    albumFocus.value = album ? album.id : null;
  }, [param]);
  useEffect(() => () => {
    albumFocus.value = null;
    // the way back only makes sense while looking at the sleeve it led to
    if (route.peek().station !== 'playlist') playlistReturn.value = null;
  }, []);

  if (!album) {
    return (
      <Panel title="Albums" class="shelf-page" dots={<Dots n={albums.length} of="records" />}>
        {param && <p class="not-here">There is no album at this address. These are the ones in the crate.</p>}
        {playlistReturn.value && <p class="back-links"><BackToList /></p>}
        <ul class="pick-list">
          {albums.map((a, i) => (
            <li key={a.id}>
              <a id={`album-${a.id}`} href={albumHref(a.id)}>
                <Drawn class="thumb-art" w={72} h={72} draw={(el) => drawFront(el, a, i)} deps={[a.id]} />
                <span class="pick-name">{a.title}</span>
                <span class="pick-by">{a.artist}, {a.year}{a.pressing && <span class="pick-vinyl"><i style={{ background: a.pressing.style === 'clear' ? `${a.pressing.colors[0]}b0` : a.pressing.colors.length > 1 ? `conic-gradient(${a.pressing.colors[0]} 70%, ${a.pressing.colors.at(-1)} 0)` : a.pressing.colors[0] }} aria-hidden="true" />{a.pressing.name} vinyl</span>}</span>
              </a>
              <SampleTag when={!!a.sample} />
            </li>
          ))}
        </ul>
      </Panel>
    );
  }
  const n = albums.length, prev = albums[(index + n - 1) % n], next = albums[(index + 1) % n];
  const rows = playlist?.tracks.flatMap((t, i) => (t.vinylId === album.id ? [{ t, i }] : [])) ?? [];
  const view = albumView.value;
  return (
    <Panel title={album.title} class="shelf-page album" dots={<Dots n={n} at={index} of="records" />}
      crumbs={<Crumbs all={{ href: '/albums', label: 'All albums' }} prev={{ href: albumHref(prev.id), title: prev.title }} next={{ href: albumHref(next.id), title: next.title }}><BackToList /></Crumbs>}>
      <p class="album-by">{album.artist}, {album.year} <SampleTag when={!!album.sample} /></p>
      <p class="sr-only" role="status">{`${album.title}, ${index + 1} of ${n}`}</p>

      {isStill.value && <SleeveFigure album={album} index={index} />}
      <div class="handle">
        <div class="joined" role="group" aria-label="Side of the sleeve">
          {VIEWS.map((v) => <button key={v.id} type="button" class="btn" aria-pressed={view === v.id} onClick={() => (albumView.value = v.id)}>{v.label}</button>)}
        </div>
        {view === 'record' && (
          <button type="button" class="btn" onClick={() => (recordAngle.value -= TURN)}>Turn record</button>
        )}
      </div>

      {album.note && <p class="note">{album.note}</p>}
      <dl class="facts">
        {album.pressing && <div><dt>Vinyl</dt><dd>{album.pressing.name}{album.pressing.detail && <span class="quiet"> {album.pressing.detail}</span>}</dd></div>}
        {album.favoriteTrack && <div><dt>Favourite track</dt><dd>{album.favoriteTrack}</dd></div>}
        <div><dt>Year</dt><dd>{album.year}</dd></div>
      </dl>
      {!!rows.length && (
        <section class="from-list">
          <h2>In the playlist</h2>
          <ul>
            {rows.map(({ t, i }) => (
              <li key={i}><a href="/playlist" class="link" onClick={(e) => { if (!playlistReturn.peek() || playlistReturn.peek()!.index !== i) playlistReturn.value = { index: i, scrollTop: -1 }; backToPlaylist(e); }}>{t.title}, track {i + 1}</a></li>
            ))}
          </ul>
        </section>
      )}
      {!!album.tracks?.length && (
        <section class="sleeve-tracks">
          <h2>On the record</h2>
          <ol>{album.tracks.map((t, i) => <li key={i} class={t === album.favoriteTrack ? 'is-favourite' : ''}>{t}</li>)}</ol>
        </section>
      )}
    </Panel>
  );
}

/* ---------- manga ---------- */
const MANGA_SIDES: { id: MangaView; label: string; alt: string }[] = [{ id: 'front', label: 'Front', alt: 'Front cover' }, { id: 'spine', label: 'Spine', alt: 'Spine' }, { id: 'back', label: 'Back', alt: 'Back cover' }];
const volume = (m: Manga) => (m.volume ? `Volume ${m.volume}` : '');

export function MangaPage({ content, param }: PageProps) {
  const list = content.manga;
  const index = list.findIndex((m) => m.id === param), m = list[index];
  useLayoutEffect(() => { mangaView.value = 'front'; mangaFocus.value = m ? m.id : null; }, [param]);
  useEffect(() => () => { mangaFocus.value = mangaHover.value = null; }, []);
  const over = (id: string) => { if (mangaHover.peek() === id) mangaHover.value = null; };

  const n = list.length, prev = list[(index + n - 1) % n], next = list[(index + 1) % n];
  const all = (
    <ul class="spine-list">
      {list.map((x) => (
        <li key={x.id}>
          <a id={`manga-${x.id}`} href={mangaHref(x.id)} aria-current={x === m ? 'true' : undefined}
            onPointerEnter={(e) => { if (e.pointerType === 'mouse') mangaHover.value = x.id; }} onPointerLeave={() => over(x.id)}
            onFocus={() => (mangaHover.value = x.id)} onBlur={() => over(x.id)}>
            <i class="spine-chip" aria-hidden="true" style={{ background: x.jacket ? `url(${x.jacket}-spine.webp) top / 100% auto` : x.palette[0], width: `${Math.max(8, x.spineMm * 0.8)}px` }} />
            <span class="pick-name">{x.title}</span>
            <span class="pick-by">{x.author}</span>
          </a>
        </li>
      ))}
    </ul>
  );
  if (!m) {
    return (
      <Panel title="Manga" sample={list.some((x) => x.sample)} class="shelf-page" dots={<Dots n={n} of="volumes" />}>
        {param && <p class="not-here">There is no volume at this address. These are the ones on the shelf.</p>}
        {all}
      </Panel>
    );
  }
  const [wide, tall] = sizeOf(m), side = MANGA_SIDES.find((v) => v.id === mangaView.value)!;
  return (
    <Panel title={m.title} class="shelf-page volume" dots={<Dots n={n} at={index} of="volumes" />}
      crumbs={<Crumbs all={{ href: '/manga', label: 'All manga' }} prev={{ href: mangaHref(prev.id), title: prev.title }} next={{ href: mangaHref(next.id), title: next.title }} />}>
      <div class="volume-top">
        <div class="volume-figure" style={{ aspectRatio: `${wide} / ${tall}` }}>
          <Drawn key={side.id} class="volume-cover" label={`${side.alt} of ${m.title}`} w={(side.id === 'spine' ? m.spineMm : wide) * 1.8} h={tall * 1.8} draw={(el) => drawMangaSide(el, m, index, side.id)} deps={[m.id, side.id]} />
        </div>
        <div>
          <p class="album-by">{m.author} <SampleTag when={!!m.sample} /></p>
          <p class="sr-only" role="status">{`${m.title}, ${index + 1} of ${n}`}</p>
          <dl class="facts one">
            {m.favoriteArc && <div><dt>Favourite arc</dt><dd>{m.favoriteArc}</dd></div>}
            {m.volume && <div><dt>On the shelf</dt><dd>{volume(m)}</dd></div>}
          </dl>
        </div>
      </div>
      <div class="handle">
        <div class="joined" role="group" aria-label="Side of the book">
          {MANGA_SIDES.map((v) => <button key={v.id} type="button" class="btn" aria-pressed={side.id === v.id} onClick={() => (mangaView.value = v.id)}>{v.label}</button>)}
        </div>
        {!isStill.value && <span class="quiet">Drag the book to turn it.</span>}
      </div>
      {m.note && <p class="note">{m.note}</p>}
      <section class="rest-of-shelf"><h2>On the shelf</h2>{all}</section>
    </Panel>
  );
}
