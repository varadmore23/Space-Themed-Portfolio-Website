/** The catalogue film in the Webb pedestal, and a drawn cover for playlists that do not supply one. */
import type { Playlist } from '../shared/contract';
import { type Ctx, coverImage, drawBlock, fit, font, loadImage } from './art';

/** Desk edge at night: one lit window, a kettle, and the pool of a lamp. */
export function drawPlaylistCover(el: HTMLCanvasElement, title: string) {
  const c = el.getContext('2d')!;
  c.setTransform(el.width / 1000, 0, 0, el.height / 1000, 0, 0);
  c.fillStyle = '#16191b'; c.fillRect(0, 0, 1000, 1000);
  // facade opposite, seen through the window
  for (let j = 0; j < 6; j++) for (let i = 0; i < 7; i++) {
    const lit = i === 4 && j === 2;
    c.fillStyle = lit ? '#e9b45c' : (i * 3 + j * 5) % 7 === 0 ? '#2f3a3f' : '#22282b';
    c.fillRect(70 + i * 126, 64 + j * 98, 104, 74);
  }
  c.fillStyle = '#efe7d6'; c.beginPath(); c.ellipse(560, 762, 520, 122, 0, 0, 7); c.fill();
  c.fillStyle = '#16191b'; c.fillRect(0, 880, 1000, 120);
  // lamp
  c.strokeStyle = '#b8472b'; c.lineWidth = 17; c.lineCap = 'round'; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(214, 768); c.lineTo(176, 566); c.lineTo(424, 420); c.stroke();
  c.fillStyle = '#b8472b'; c.beginPath(); c.ellipse(214, 776, 92, 20, 0, 0, 7); c.fill();
  c.save(); c.translate(438, 424); c.rotate(-0.42); c.beginPath(); c.moveTo(-34, -44); c.lineTo(34, -44); c.lineTo(112, 66); c.lineTo(-112, 66); c.closePath(); c.fill(); c.restore();
  // cup, paper, pencil
  c.fillStyle = '#3d5a5c'; c.fillRect(706, 690, 92, 84); c.strokeStyle = '#3d5a5c'; c.lineWidth = 13; c.beginPath(); c.arc(802, 728, 24, -1.4, 1.4); c.stroke();
  c.fillStyle = '#cfc3a8'; c.beginPath(); c.moveTo(420, 772); c.lineTo(620, 756); c.lineTo(664, 818); c.lineTo(440, 836); c.fill();
  c.strokeStyle = '#16191b'; c.lineWidth = 7; c.beginPath(); c.moveTo(500, 812); c.lineTo(604, 772); c.stroke();
  c.fillStyle = '#efe7d6'; fit(c, title, 860, 74, 800, 'expanded'); c.fillText(title, 66, 962);
}

/** Backlit film: light comes through the lettering, so everything unlit is near black. */
export async function drawCatalogue(el: HTMLCanvasElement, playlist: Playlist | null) {
  const im = playlist?.coverPath ? await loadImage(playlist.coverPath) : null;
  const c = el.getContext('2d')!;
  c.setTransform(el.height / 700, 0, 0, el.height / 700, 0, 0);
  const W = (el.width / el.height) * 700;
  c.fillStyle = '#0d0c0a'; c.fillRect(0, 0, W, 700);
  if (!playlist) return;
  const size = 372;
  if (im) coverImage(c, im, 48, 52, size, size);
  c.fillStyle = '#f6e9cf';
  const y = drawBlock(c, playlist.title, 48, 456, size, 130, 68, 800, 'expanded');
  font(c, 24, 500); c.fillStyle = '#c9b998'; c.fillText(`${playlist.tracks.length} tracks`, 50, y + 34);
  rows(c, playlist, 476, W - 48 - 476);
  // sprocket marks and a slightly uneven lamp behind the film
  c.fillStyle = '#4b4234'; for (let x = 20; x < W; x += 44) { c.fillRect(x, 10, 20, 10); c.fillRect(x, 680, 20, 10); }
}
function rows(c: Ctx, p: Playlist, x: number, w: number) {
  const max = 8, list = p.tracks.slice(0, max), h = 74;
  list.forEach((t, i) => {
    const y = 60 + i * h;
    c.fillStyle = '#5a4f3d'; c.fillRect(x, y + h - 8, w, 1.5);
    c.fillStyle = '#c9b998'; font(c, 26, 600); c.textAlign = 'right'; c.fillText(String(i + 1), x + 32, y + 40); c.textAlign = 'left';
    c.fillStyle = '#f6e9cf'; fit(c, t.title, w - 60, 30, 700); c.fillText(t.title, x + 52, y + 28);
    c.fillStyle = '#c9b998'; fit(c, t.artist, w - 60, 22, 500); c.fillText(t.artist, x + 52, y + 54);
  });
}
