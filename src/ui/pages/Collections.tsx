/** Albums, manga and playlist come from src/collections/ui.tsx in their own chunk. If it cannot load, the same content is listed plainly. */
import type { ComponentType } from 'preact';
import { effect } from '@preact/signals';
import { useEffect, useState } from 'preact/hooks';
import type { SiteContent } from '../../shared/contract';
import { content } from '../../content';
import { sceneStatus } from '../../shared/store';
import { Crumbs, Panel } from '../kit';

type Page = 'albums' | 'manga' | 'playlist';
type PageProps = { content: SiteContent; param?: string };
type Loaded = Partial<Record<'AlbumsPage' | 'MangaPage' | 'PlaylistPage', ComponentType<PageProps>>>;
const NAMES = { albums: 'AlbumsPage', manga: 'MangaPage', playlist: 'PlaylistPage' } as const;
const load = import.meta.glob<Loaded>('../../collections/ui.tsx')['../../collections/ui.tsx'];
let ready: Loaded | null = null;
/** fetched while the visitor is still looking around, so the first record or book opens without a pause */
effect(() => { if (sceneStatus.value === 'ready') setTimeout(() => { if (!ready) load?.().then((m) => { ready ??= m; }, () => {}); }, 1200); });

export function CollectionView({ page, param }: { page: Page; param?: string }) {
  const [mod, set] = useState<Loaded | null>(ready);
  useEffect(() => {
    if (ready) return;
    let on = true;
    (load ? load() : Promise.reject(new Error('collections are not part of this build')))
      .then((m) => (ready = m), (e) => { console.error(e); return (ready = {}); })
      .then((m) => { if (on) set(m); });
    return () => { on = false; };
  }, []);
  if (!mod) return null;
  const Full = mod[NAMES[page]];
  return Full ? <Full content={content} param={param} /> : <PlainList page={page} param={param} />;
}

function PlainList({ page, param }: { page: Page; param?: string }) {
  if (page === 'playlist') {
    const p = content.playlist!;
    return (
      <Panel title="Playlist" sample={p.sample}>
        <p class="pl-name">{p.title}</p>
        {p.description && <p>{p.description}</p>}
        <p class="quiet">{p.tracks.length} tracks</p>
        <ol class="plain-list numbered">{p.tracks.map((t, i) => <li key={i}><strong>{t.title}</strong> <span class="quiet">{t.artist}</span> {t.vinylId && <a class="link" href={`/albums/${t.vinylId}`}>Find on shelf</a>}</li>)}</ol>
        {p.appleMusicUrl && <a class="btn" href={p.appleMusicUrl} target="_blank" rel="noopener noreferrer">View on Apple Music ↗</a>}
      </Panel>
    );
  }
  const rows = page === 'albums'
    ? content.albums.map((a) => ({ id: a.id, title: a.title, by: `${a.artist}, ${a.year}`, fav: a.favoriteTrack ? `Favourite track: ${a.favoriteTrack}` : '', note: a.note }))
    : content.manga.map((m) => ({ id: m.id, title: m.title, by: m.author, fav: m.favoriteArc ? `Favourite arc: ${m.favoriteArc}` : '', note: m.note }));
  const one = rows.find((r) => r.id === param);
  return (
    <Panel title={one?.title ?? (page === 'albums' ? 'Albums' : 'Manga')} crumbs={one && <Crumbs all={{ href: `/${page}`, label: page === 'albums' ? 'All albums' : 'All manga' }} />}>
      {one ? <><p>{one.by}</p>{one.fav && <p>{one.fav}</p>}{one.note && <p>{one.note}</p>}</>
        : <ul class="plain-list">{rows.map((r) => <li key={r.id}><a class="link" href={`/${page}/${r.id}`}>{r.title}</a> <span class="quiet">{r.by}</span></li>)}</ul>}
    </Panel>
  );
}
