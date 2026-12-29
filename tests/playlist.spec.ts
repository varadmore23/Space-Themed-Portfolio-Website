import { content, playlistRaw } from './content';
import { expect, still, test } from './helpers';
import { readPlaylist } from '../src/content/playlist';

const ids = new Set(content.albums.map((a) => a.id));
const base = () => JSON.parse(playlistRaw) as { tracks: { title: string; artist: string; vinylId?: string }[]; [k: string]: unknown };

test('the page lists every track in order and the count comes from the list', async ({ page }) => {
  await still(page);
  await page.goto('/playlist');
  const rows = page.locator('main ol > li');
  await expect(rows).toHaveCount(content.playlist.tracks.length);
  const text = await rows.allInnerTexts();
  content.playlist.tracks.forEach((t, i) => { expect(text[i]).toContain(t.title); expect(text[i]).toContain(t.artist); });
  await expect(page.locator('main')).toContainText(new RegExp(`(^|\\D)${content.playlist.tracks.length} songs`));
  await expect(rows.getByRole('link', { name: /find on shelf/i })).toHaveCount(content.playlist.tracks.filter((t) => t.vinylId && ids.has(t.vinylId)).length);
  await expect(page.getByRole('link', { name: /apple music/i })).toHaveCount(content.playlist.appleMusicUrl ? 1 : 0);
});

test('reordering the file reorders the list and nothing else', () => {
  const d = base(); d.tracks.reverse();
  const r = readPlaylist(JSON.stringify(d), ids);
  expect(r.problems).toEqual([]);
  expect(r.playlist!.tracks.map((t) => t.title)).toEqual([...content.playlist.tracks].reverse().map((t) => t.title));
});
test('an unknown vinylId keeps the track and drops the link', () => {
  const d = base(); d.tracks[0].vinylId = 'no-such-record';
  const r = readPlaylist(JSON.stringify(d), ids);
  expect(r.playlist!.tracks).toHaveLength(d.tracks.length);
  expect(r.playlist!.tracks[0].vinylId).toBeUndefined();
  expect(r.problems.join()).toContain('no-such-record');
});
test('broken input never throws', () => {
  for (const raw of ['', '{', '[]', 'null', '{"title":"x"}', '{"title":"x","tracks":[null,1,{"artist":"a"}]}']) {
    const r = readPlaylist(raw, ids);
    expect(r.playlist, raw).toBeNull(); expect(r.problems.length, raw).toBeGreaterThan(0);
  }
});
test('only a real Apple Music address and a local cover are accepted', () => {
  const at = (o: object) => readPlaylist(JSON.stringify({ ...base(), ...o }), ids).playlist!;
  expect(at({ appleMusicUrl: 'https://music.apple.com/gb/playlist/x/pl.1' }).appleMusicUrl).toBeTruthy();
  for (const u of ['', 'http://music.apple.com/x', 'https://music.apple.com.evil.test/x', 'javascript:alert(1)']) expect(at({ appleMusicUrl: u }).appleMusicUrl, u).toBeUndefined();
  for (const c of ['https://cdn.test/c.jpg', '//cdn.test/c.jpg']) expect(at({ coverPath: c }).coverPath, c).toBeUndefined();
});
