/** What can be opened, worked out from the content. Empty sections have no entry here, so no link to them exists. */
import type { LogTab, Route, StationId } from '../shared/contract';
import { content } from '../content';

const c = content;
export const LOG_TABS: { tab: LogTab; label: string }[] = (
  [
    { tab: 'education', label: 'Education' },
    { tab: 'roles', label: 'Roles' },
    { tab: 'awards', label: 'Awards' },
    { tab: 'certifications', label: 'Certifications' },
  ] as const
).filter((t) => c.log.some((e) => e.tab === t.tab));

export const has = {
  projects: c.projects.length > 0,
  log: LOG_TABS.length > 0,
  about: c.identity.bio.length > 0 || c.skills.length > 0,
  resume: c.log.length > 0 || c.projects.length > 0,
  albums: c.albums.length > 0,
  manga: c.manga.length > 0,
  playlist: !!c.playlist,
  contact: !!c.identity.email || c.links.length > 0 || !!c.contactEndpoint,
  guide: true,
};

const many = (n: number, one: string, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
export interface Section { key: string; station: StationId; label: string; href: string; /** said under the name while it is pointed at */ note: string; count?: number }
/** Every section with the one name it has everywhere: over its object, in the line of links, in the menu and as its title. */
export const SECTIONS: Section[] = ([
  has.projects && { key: 'projects', station: 'projects', label: 'Projects', href: '/projects', note: many(c.projects.length, 'project'), count: c.projects.length },
  has.resume && { key: 'resume', station: 'about', label: 'Résumé', href: '/resume', note: c.identity.resumePdf ? 'Read it or take the PDF' : 'On one page' },
  has.about && { key: 'about', station: 'about', label: 'About', href: '/about', note: 'My work and skills' },
  has.log && { key: 'log', station: 'log', label: 'Experience', href: '/log', note: LOG_TABS.map((t, i) => (i ? t.label.toLowerCase() : t.label)).join(', ') },
  has.contact && { key: 'contact', station: 'contact', label: 'Contact', href: '/contact', note: 'Email and links' },
  has.albums && { key: 'albums', station: 'albums', label: 'Albums', href: '/albums', note: many(c.albums.length, 'record'), count: c.albums.length },
  has.manga && { key: 'manga', station: 'manga', label: 'Manga', href: '/manga', note: many(c.manga.length, 'volume'), count: c.manga.length },
  has.playlist && { key: 'playlist', station: 'playlist', label: 'Playlist', href: '/playlist', note: many(c.playlist?.tracks.length ?? 0, 'song'), count: c.playlist?.tracks.length },
  has.guide && { key: 'guide', station: 'guide', label: 'Guide', href: '/guide', note: 'What is on the desk' },
] as (Section | false)[]).filter((s): s is Section => !!s);

export const projectBySlug = (slug?: string | null) => c.projects.find((p) => p.slug === slug);

export interface GuideEntry { station: StationId; object: string; opens: string; href: string }
/** Reading order follows the desk from left to right. */
export const GUIDE: GuideEntry[] = ([
  has.manga && { station: 'manga', object: 'Reading shelf', opens: 'Manga', href: '/manga' },
  has.about && { station: 'about', object: 'Badge and drawer', opens: 'About', href: '/about' },
  has.projects && { station: 'projects', object: 'Star finder', opens: 'Projects', href: '/projects' },
  has.log && { station: 'log', object: 'Flight log', opens: 'Experience', href: '/log' },
  has.playlist && { station: 'playlist', object: 'Telescope model', opens: 'Playlist', href: '/playlist' },
  has.contact && { station: 'contact', object: 'Console', opens: 'Contact', href: '/contact' },
  has.albums && { station: 'albums', object: 'Record crate', opens: 'Albums', href: '/albums' },
] as (GuideEntry | false)[]).filter((e): e is GuideEntry => !!e);

export function pageTitle(r: Route): string {
  const name = c.identity.name;
  const find = () => {
    switch (r.page) {
      case 'home': return '';
      case 'projects': return r.param ? projectBySlug(r.param)?.title ?? 'Project not found' : 'Projects';
      case 'log': {
        const tab = LOG_TABS.find((t) => t.tab === r.param);
        return tab && r.param ? `${tab.label}, experience` : 'Experience';
      }
      case 'about': return 'About';
      case 'resume': return null;
      case 'albums': return c.albums.find((a) => a.id === r.param)?.title ?? 'Albums';
      case 'manga': return c.manga.find((m) => m.id === r.param)?.title ?? 'Manga';
      case 'playlist': return c.playlist ? `Playlist, ${c.playlist.title}` : 'Playlist';
      case 'contact': return 'Contact';
      case 'rocky': return 'Rocky';
      case 'tray': return 'On the desk';
      case 'guide': return 'Guide';
      default: return 'Page not found';
    }
  };
  const t = find();
  if (t === null) return `${name}, résumé`;
  return t ? `${t} | ${name}` : c.identity.role ? `${name}, ${c.identity.role.toLowerCase()}` : name;
}
