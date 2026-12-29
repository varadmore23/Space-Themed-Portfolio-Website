import type { Manga } from '../src/shared/contract';

/**
 * The reading shelf, left to right.
 * `jacket` is the start of the picture names in public/content/covers: `<jacket>.webp` is the front, `<jacket>-spine.webp` and
 * `<jacket>-back.webp` the other sides, `<jacket>-sheet.webp` all three side by side in small, for the shelf. See docs/CONTENT.md.
 * Without `jacket` one is drawn from `palette`: [jacket, lettering, detail]. `spineMm` is the thickness, `sizeMm` width and height.
 * Optional: `favoriteArc`, `volume` and `note`. Keep `note` free of spoilers.
 */
export const manga: Manga[] = [
  { id: 'one-piece', title: 'One Piece', author: 'Eiichiro Oda', note: 'A boy made of rubber puts together a crew and goes looking for the treasure that would make him King of the Pirates.', volume: 1, jacket: '/content/covers/one-piece-1', palette: ['#e6d8b0', '#a51d1a', '#f0b21c'], spineMm: 17, sizeMm: [126, 191] },
  { id: 'vagabond', title: 'Vagabond', author: 'Takehiko Inoue', note: 'The swordsman Miyamoto Musashi, retold in brush and ink.', volume: 1, jacket: '/content/covers/vagabond-1', palette: ['#0d0c0d', '#ece7dc', '#d23a2a'], spineMm: 22, sizeMm: [133, 191] },
  { id: 'frieren', title: 'Frieren: Beyond Journey\'s End', author: 'Kanehito Yamada and Tsukasa Abe', note: 'The heroes have already won. An elf who outlives them all sets out to understand the friends she barely got to know.', volume: 1, jacket: '/content/covers/frieren-1', palette: ['#f0ece4', '#23314a', '#17a08f'], spineMm: 16, sizeMm: [127, 191] },
  { id: 'orb', title: 'Orb: On the Movements of the Earth', author: 'Uoto', note: 'In fifteenth-century Europe, a gifted boy meets a man who has staked his life on a forbidden idea: that the Earth moves.', volume: 1, jacket: '/content/covers/orb-1', palette: ['#dbd4ba', '#241812', '#7a1f1f'], spineMm: 25, sizeMm: [149, 210] },
  { id: 'monster', title: 'Monster', author: 'Naoki Urasawa', note: 'A surgeon saves a boy’s life, and years later learns what that boy has become.', volume: 1, jacket: '/content/covers/monster-1', palette: ['#803a3c', '#120d0c', '#a9834f'], spineMm: 30, sizeMm: [146, 210] },
  { id: 'vinland-saga', title: 'Vinland Saga', author: 'Makoto Yukimura', note: 'A young Viking follows the man who killed his father, waiting for a fair duel.', volume: 1, jacket: '/content/covers/vinland-saga-1', palette: ['#0f7fb4', '#f2f7f8', '#0b2c52'], spineMm: 35, sizeMm: [150, 204] },
  { id: 'insomniacs-after-school', title: 'Insomniacs After School', author: 'Makoto Ojiro', note: 'Two students who cannot sleep find the school’s old observatory, and each other.', volume: 1, jacket: '/content/covers/insomniacs-after-school-1', palette: ['#dcdccb', '#26262b', '#7ab9e8'], spineMm: 15, sizeMm: [147, 210] },
  { id: 'delicious-in-dungeon', title: 'Delicious in Dungeon', author: 'Ryoko Kui', note: 'Broke and hungry, a party of adventurers cooks the monsters it meets on the way down to save a friend.', volume: 1, jacket: '/content/covers/delicious-in-dungeon-1', palette: ['#a24a33', '#f3e6c8', '#d8c98a'], spineMm: 16, sizeMm: [146, 210] },
  { id: 'oshi-no-ko', title: 'Oshi no Ko', author: 'Aka Akasaka and Mengo Yokoyari', note: 'A doctor and his favourite idol end up far closer than either expected, and see the side of show business that fans do not.', volume: 1, jacket: '/content/covers/oshi-no-ko-1', palette: ['#fdeaf3', '#1c1622', '#ec3f8f'], spineMm: 20, sizeMm: [127, 191] },
  { id: 'smoking-behind-the-supermarket', title: 'Smoking Behind the Supermarket with You', author: 'Jinushi', note: 'A tired office worker and a supermarket cashier keep meeting for a cigarette after closing time.', volume: 1, jacket: '/content/covers/smoking-behind-the-supermarket-1', palette: ['#f6f5f1', '#39405c', '#de5462'], spineMm: 15, sizeMm: [147, 210] },
];
