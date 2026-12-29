import type { Playlist, PlaylistTrack } from '../shared/contract';

export interface PlaylistResult { playlist: Playlist | null; problems: string[] }

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** Reads playlist.json text. Bad parts are left out and described; it never throws. */
export function readPlaylist(raw: string, vinylIds: ReadonlySet<string>): PlaylistResult {
  const problems: string[] = [];
  const say = (m: string) => problems.push(`content/playlist.json: ${m}`);

  let data: unknown;
  try {
    data = JSON.parse(raw.replace(/^\uFEFF/, ''));
  } catch (e) {
    const message = (e as Error).message;
    const at = /position (\d+)/.exec(message);
    const line = at ? ` near line ${raw.slice(0, Number(at[1])).split('\n').length}` : '';
    say(`this is not valid JSON${line}. Look for a missing comma or quote. (${message})`);
    return { playlist: null, problems };
  }
  if (!isRecord(data)) { say('the file must contain one object: { "title": ..., "tracks": [...] }.'); return { playlist: null, problems }; }

  let title = text(data.title);
  if (!title) { say('"title" is missing, so the page says "Playlist".'); title = 'Playlist'; }

  const tracks: PlaylistTrack[] = [];
  if (!Array.isArray(data.tracks)) say('"tracks" must be a list.');
  else data.tracks.forEach((t: unknown, i) => {
    const row = `track ${i + 1}`;
    if (!isRecord(t)) { say(`${row} is not an object, so it was left out.`); return; }
    const name = text(t.title), artist = text(t.artist), vinylId = text(t.vinylId);
    if (!name) { say(`${row} has no "title", so it was left out.`); return; }
    if (!artist) say(`${row} ("${name}") has no "artist".`);
    const track: PlaylistTrack = { title: name, artist };
    if (vinylId) {
      if (vinylIds.has(vinylId)) track.vinylId = vinylId;
      else say(`${row} ("${name}") has vinylId "${vinylId}", but no album in content/albums.ts has that id. The track is listed without "Find on shelf".`);
    }
    tracks.push(track);
  });

  const playlist: Playlist = { title, tracks };
  if (data.sample === true) playlist.sample = true;
  if (text(data.description)) playlist.description = text(data.description);

  const cover = text(data.coverPath);
  if (cover && !/^\/(?!\/)/.test(cover)) say(`"coverPath" must be a local path that starts with one "/", not "${cover}". No cover is shown.`);
  else if (cover) playlist.coverPath = cover;

  const url = text(data.appleMusicUrl);
  if (url && !/^https:\/\/([a-z0-9-]+\.)*music\.apple\.com\//i.test(url)) say(`"appleMusicUrl" must start with https://music.apple.com/, not "${url}". The link is not shown.`);
  else if (url) playlist.appleMusicUrl = url;

  return { playlist: tracks.length ? playlist : null, problems };
}
