import { readFileSync } from 'node:fs';
import { identity } from '../content/identity';
import { links as allLinks } from '../content/links';
import { projects } from '../content/projects';
import { albums } from '../content/albums';
import { manga } from '../content/manga';
import { skills } from '../content/skills';
import type { Playlist } from '../src/shared/contract';

export const playlistRaw = readFileSync(new URL('../content/playlist.json', import.meta.url), 'utf8');
const playlist = JSON.parse(playlistRaw) as Playlist;
export const links = allLinks.filter((l) => !l.sample);
export const content = { name: identity.name, role: identity.role, email: identity.email, projects, albums, manga, skills, playlist };

/** a title as a pattern, brackets and all */
export const exactly = (t: string) => new RegExp(t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
/** No song in the playlist is on a listed album yet, so the tests link the last one to a sleeve as the page loads. */
export const LINKED = { index: playlist.tracks.length - 1, album: 'stick-season' };
export async function linkLastTrack(page: import('@playwright/test').Page) {
  await page.route(/\/assets\/.*\.js$/, async (r) => {
    const res = await r.fetch(), title = playlist.tracks[LINKED.index].title;
    await r.fulfill({ response: res, body: (await res.text()).replace(new RegExp(`(\\\\?"title\\\\?":\\s*(\\\\?")${title}\\\\?",)`), (_m, a, q) => `${a}${q}vinylId${q}:${q}${LINKED.album}${q},`) });
  });
}
