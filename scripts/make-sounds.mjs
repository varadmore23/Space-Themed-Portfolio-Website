// Records every sound in src/shared/sounds.json with ElevenLabs and puts the files in public/sounds.
//   $env:ELEVENLABS_API_KEY = '...'; node scripts/make-sounds.mjs            everything that has no file yet
//   node scripts/make-sounds.mjs key page                                    these again
//   node scripts/make-sounds.mjs --list                                      what would be made; needs no key
// The key is only read from the environment. It is never printed or stored.
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const LIST = new URL('../src/shared/sounds.json', import.meta.url), OUT = new URL('../public/sounds/', import.meta.url);
const list = JSON.parse(readFileSync(LIST, 'utf8')), args = process.argv.slice(2), dry = args.includes('--list'), names = args.filter((a) => !a.startsWith('--'));
const wanted = Object.keys(list.sounds).filter((n) => (names.length ? names.includes(n) : !list.sounds[n].files.length));
if (names.some((n) => !list.sounds[n])) { console.error('Unknown:', names.filter((n) => !list.sounds[n]).join(', ')); process.exit(1); }
if (dry) { for (const n of wanted) { const s = list.sounds[n]; console.log(`${n.padEnd(11)} ${s.takes} x ${s.seconds} s  ${s.prompt}`); } process.exit(0); }
const key = process.env.ELEVENLABS_API_KEY; if (!key) { console.error('Set ELEVENLABS_API_KEY first.'); process.exit(1); }
const API = 'https://api.elevenlabs.io/v1';
async function ask(path, body) {
  const r = await fetch(API + path, { method: body ? 'POST' : 'GET', headers: { 'xi-api-key': key, 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  if (!r.ok) throw new Error(`${path.split('?')[0]} answered ${r.status}: ${(await r.text()).slice(0, 300)}`);
  return r;
}
/** cuts the silence before it, evens the level and fades the end */
function finish(raw, file, seconds) {
  const tmp = new URL(`raw-${file}`, OUT); writeFileSync(tmp, raw);
  const trim = seconds ? 'silenceremove=start_periods=1:start_threshold=-45dB,' : '';
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', decodeURIComponent(tmp.pathname).replace(/^\/(\w:)/, '$1'), '-af', `${trim}alimiter=limit=0.9:level=true`, '-ac', '1', '-ar', '44100', '-b:a', '128k', decodeURIComponent(new URL(file, OUT).pathname).replace(/^\/(\w:)/, '$1')], { encoding: 'utf8' });
  rmSync(tmp); if (r.status !== 0) throw new Error(r.error?.message ?? r.stderr);
}
mkdirSync(OUT, { recursive: true });
for (const name of wanted) {
  const s = list.sounds[name], files = [];
  for (let i = 1; i <= s.takes; i++) {
    const file = `${name}-${i}.mp3`;
    finish(Buffer.from(await (await ask('/sound-generation?output_format=mp3_44100_128', { text: s.prompt, duration_seconds: Math.max(0.5, s.seconds), prompt_influence: 0.6, ...(s.loop && { loop: true }) })).arrayBuffer()), file, s.loop ? 0 : s.seconds);
    files.push(file); console.log(file);
  }
  s.files = files; writeFileSync(LIST, JSON.stringify(list, null, 2) + '\n'); // kept after each one, so a stop loses nothing
}
