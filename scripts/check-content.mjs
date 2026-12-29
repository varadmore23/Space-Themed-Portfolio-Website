// Reports what in content/ is still a sample, which files are missing, and which references point nowhere.
// Exits with an error only for broken references. Run: node scripts/check-content.mjs
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

process.removeAllListeners('warning');           // Node announces that it can read .ts files
const root = new URL('../', import.meta.url);
const get = (p) => import(new URL(p, root).href);
const [{ identity }, { links }, { projects }, { log }, { skills }, { albums }, { manga }, { site }, { readPlaylist }] = await Promise.all(
  ['content/identity.ts', 'content/links.ts', 'content/projects.ts', 'content/log.ts', 'content/skills.ts', 'content/albums.ts', 'content/manga.ts', 'content/site.ts', 'src/content/playlist.ts'].map(get),
);
const rawPlaylist = readFileSync(new URL('content/playlist.json', root), 'utf8');
const { playlist, problems } = readPlaylist(rawPlaylist, new Set(albums.map((a) => a.id)));

/* ---------- broken references ---------- */
const broken = [];
const slugs = new Set(projects.map((p) => p.slug));
const point = (file, what, list = []) => list.forEach((s) => { if (!slugs.has(s)) broken.push(`${file}: ${what} points to project "${s}", which is not in content/projects.ts`); });
log.forEach((e) => point('content/log.ts', `"${e.title}"`, e.projects));
skills.forEach((s) => point('content/skills.ts', `"${s.name}"`, s.projects));
for (const [file, key, items] of [['projects', 'slug', projects], ['log', 'id', log], ['skills', 'id', skills], ['albums', 'id', albums], ['manga', 'id', manga]]) {
  const seen = new Set();
  for (const it of items) {
    const v = it[key];
    if (seen.has(v)) broken.push(`content/${file}.ts: ${key} "${v}" is used twice`);
    if (!/^[a-z0-9][a-z0-9-]*$/.test(v)) broken.push(`content/${file}.ts: ${key} "${v}" is part of an address. Use small letters, numbers and hyphens only`);
    seen.add(v);
  }
}
const notes = [];
for (const p of problems) (/vinylId/.test(p) ? broken : notes).push(p);
if (skills.length > 8) notes.push(`content/skills.ts: the drawer holds eight tools and there are ${skills.length} skills. All are listed on the page, but only the first eight have a tool`);

/* ---------- missing files ---------- */
const missing = [];
const file = (from, path) => {
  if (!path) return;
  if (!path.startsWith('/')) return missing.push(`${from}: "${path}" must start with "/"`);
  const at = fileURLToPath(new URL(`public${path}`, root));
  if (!existsSync(at)) missing.push(`${from}: public${path}`);
  else if (statSync(at).size > 400_000 && !/\.pdf$/i.test(path)) notes.push(`public${path} is ${Math.round(statSync(at).size / 1000)} KB. Below 200 KB loads better on phones`);
};
projects.forEach((p) => [p.image, ...(p.gallery ?? [])].forEach((i) => { file(`content/projects.ts, ${p.title}`, i.src); if (!i.alt) notes.push(`content/projects.ts, ${p.title}: ${i.src} has no description (alt)`); }));
albums.forEach((a) => file(`content/albums.ts, ${a.title}`, a.coverPath));
manga.forEach((m) => m.jacket && ['', '-spine', '-back', '-sheet'].forEach((s) => file(`content/manga.ts, ${m.title}`, `${m.jacket}${s}.webp`)));
file('content/playlist.json', playlist?.coverPath);
file('content/identity.ts, portrait', identity.portrait);
file('content/site.ts, résumé', site.resumePdf || identity.resumePdf);

/* ---------- samples ---------- */
const sample = [
  ['identity.ts', [identity], (i) => i.name], ['links.ts', links, (l) => l.label], ['projects.ts', projects, (p) => p.title], ['log.ts', log, (e) => e.title],
  ['skills.ts', skills, (s) => s.name], ['albums.ts', albums, (a) => a.title], ['manga.ts', manga, (m) => m.title], ['playlist.json', playlist ? [playlist] : [], (p) => p.title],
].map(([f, items, name]) => [f, items.filter((i) => i.sample).map(name), items.length]).filter(([, s]) => s.length);

const print = (title, lines) => { if (lines.length) console.log(`\n${title}\n${lines.map((l) => `  ${l}`).join('\n')}`); };
print('Still sample content:', sample.map(([f, names, all]) => `content/${f}: ${names.length} of ${all} (${names.join(', ')})`));
print('Missing files:', missing);
print('Worth a look:', notes);
print('Broken references:', broken);
if (!sample.length && !missing.length && !broken.length) console.log('\nContent: everything is yours and every file is present.');
if (sample.length) console.log('\nTo build without samples, set VITE_HIDE_SAMPLES=1. See docs/CONTENT.md.');
if (broken.length) process.exit(1);
