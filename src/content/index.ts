/** The one place that reads content/. Everything else imports `content` from here. */
import type { Identity, Sampled, SiteContent } from '../shared/contract';
import { identity } from '../../content/identity';
import { links } from '../../content/links';
import { projects } from '../../content/projects';
import { log } from '../../content/log';
import { skills } from '../../content/skills';
import { albums } from '../../content/albums';
import { manga } from '../../content/manga';
import { site } from '../../content/site';
import playlistRaw from '../../content/playlist.json?raw';
import { readPlaylist } from './playlist';

export const hideSamples = import.meta.env.VITE_HIDE_SAMPLES === '1';
const own = <T extends Sampled>(items: T[]): T[] => (hideSamples ? items.filter((i) => !i.sample) : items);

const shownProjects = own(projects);
const slugs = new Set(shownProjects.map((p) => p.slug));
/** drop links to projects that do not exist or are hidden */
const known = (list: string[] = []) => list.filter((s) => slugs.has(s));

const shownAlbums = own(albums);
const read = readPlaylist(playlistRaw, new Set(albums.map((a) => a.id)));
const shownIds = new Set(shownAlbums.map((a) => a.id));
const playlist = read.playlist && !(hideSamples && read.playlist.sample)
  ? { ...read.playlist, tracks: read.playlist.tracks.map((t) => (t.vinylId && !shownIds.has(t.vinylId) ? { title: t.title, artist: t.artist } : t)) }
  : null;

/** With samples hidden, an unedited identity must not present a made-up person as real. */
const person: Identity = hideSamples && identity.sample
  ? { name: 'Portfolio', role: '', line: '', bio: [] }
  : { ...identity };
if (site.resumePdf) person.resumePdf = site.resumePdf;

export const content: SiteContent = {
  identity: person,
  links: own(links),
  projects: shownProjects,
  log: own(log).map((e) => ({ ...e, projects: known(e.projects) })),
  skills: own(skills).map((s) => ({ ...s, projects: known(s.projects) })),
  albums: shownAlbums,
  manga: own(manga),
  playlist,
  ...(site.contactEndpoint ? { contactEndpoint: site.contactEndpoint } : {}),
};

/** Readable descriptions of anything that had to be left out. The page still works. */
export const contentProblems: string[] = read.problems;
for (const p of contentProblems) console.warn(p);
