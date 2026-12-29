import type { Album } from '../src/shared/contract';

/**
 * The record crate, front to back. `coverPath` is the real artwork; without one a sleeve is drawn from `palette`.
 * `id` is used in the address (/albums/<id>) and by `vinylId` in playlist.json.
 * `pressing` is a real coloured edition, with the page it was looked up on; albums without one have standard black vinyl.
 * Optional: `favoriteTrack` and `note` (a line of your own). `palette` is taken from the cover: main, contrast, accent.
 */
export const albums: Album[] = [
  {
    id: "mind-of-mine", title: "Mind of Mine (Deluxe Edition)", artist: "ZAYN", year: 2016, coverPath: "/content/covers/mind-of-mine.webp", palette: ["#151311", "#eae7db", "#daa37f"], labelColor: "#daa37f",
    pressing: { name: "Neon green", detail: "2LP, deluxe edition", style: "solid", colors: ["#6fe81f"], source: "https://imusic.no/music/0889853124718/zayn-2017-mind-of-mine-lp" },
    tracks: ["MiNd Of MiNdd (Intro)", "PILLOWTALK", "iT's YoU", "BeFoUr", "sHe", "dRuNk", "INTERMISSION: fLoWer", "rEaR vIeW", "wRoNg (feat. Kehlani)", "fOoL fOr YoU", "BoRdErSz", "tRuTh", "lUcOzAdE", "TiO", "BLUE", "BRIGHT", "LIKE I WOULD", "SHE DON'T LOVE ME"],
  },
  {
    id: "icarus-falls", title: "Icarus Falls", artist: "ZAYN", year: 2018, coverPath: "/content/covers/icarus-falls.webp", palette: ["#464351", "#f9f6f0", "#1b1f3a"], labelColor: "#1b1f3a",
    pressing: { name: "Hot pink", detail: "2LP", style: "solid", colors: ["#ff3f97"], source: "https://www.ebay.com/itm/116389356520" },
    tracks: ["Let Me", "Natural", "Back To Life", "Common", "Imprint", "Stand Still", "Tonight", "Flight Of The Stars", "If I Got You", "Talk To Me", "There You Are", "I Don't Mind", "Icarus Interlude", "Good Guy", "You Wish You Knew", "Sour Diesel", "Satisfaction", "Scripted", "Entertainer", "All That", "Good Years", "Fresh Air", "Rainberry", "Insomnia", "No Candle No Light (feat. Nicki Minaj)", "Fingers", "Too Much (feat. Timbaland)", "Still Got Time (feat. PARTYNEXTDOOR)", "Dusk Till Dawn (feat. Sia) [Radio Edit]"],
  },
  {
    id: "nobody-is-listening", title: "Nobody Is Listening", artist: "ZAYN", year: 2021, coverPath: "/content/covers/nobody-is-listening.webp", palette: ["#512325", "#d0c7b8", "#d23220"], labelColor: "#d23220",
    tracks: ["Calamity", "Better", "Outside", "Vibez", "When Love's Around (feat. Syd)", "Connexion", "Sweat", "Unf**kwitable", "Windowsill (feat. Devlin)", "Tightrope", "River Road"],
  },
  {
    id: "room-under-the-stairs", title: "Room Under the Stairs (Z Sides)", artist: "ZAYN", year: 2024, coverPath: "/content/covers/room-under-the-stairs.webp", palette: ["#181818", "#979797", "#979797"], labelColor: "#979797",
    pressing: { name: "Forest green with neon splatter", detail: "2LP", style: "splatter", colors: ["#17452c", "#c9ff3a"], source: "https://vinyl.com/products/zayn-room-under-the-stairs" },
    tracks: ["Dreamin", "What I Am", "Grateful", "Alienated", "My Woman", "How It Feels", "Stardust", "Gates Of Hell", "Birds On A Cloud", "Concrete Kisses", "False Starts", "The Time", "Something In The Water", "Shoot At Will", "Fuchsia Sea", "Ignorance Ain't Bliss (Demo)", "Lied To", "In The Bag", "Gave", "Alienated (Demo)"],
  },
  {
    id: "konnakol", title: "KONNAKOL (Deluxe)", artist: "ZAYN", year: 2026, coverPath: "/content/covers/konnakol.webp", palette: ["#505352", "#dadada", "#52756a"], labelColor: "#52756a",
    pressing: { name: "Swimming Through Seas blue", detail: "LP, first pressing", style: "marble", colors: ["#1f6fa8", "#7cc7e0", "#0d3a66"], source: "https://shop.udiscovermusic.com/products/zayn-konnakol-first-pressing-swimming-through-seas-color-vinyl" },
    tracks: ["Nusrat", "Betting Folk", "Used to the Blues", "Sideways", "5th Element", "Prayers", "Side Effects", "Met Tonight", "Fatal", "Take Turns", "Blooming", "Like I Have You", "Loving The Way I Do", "Breathe", "Die For Me", "Bad For You", "Daydreamin’", "Raise the Dead"],
  },
  {
    id: "zach-bryan", title: "Zach Bryan", artist: "Zach Bryan", year: 2023, coverPath: "/content/covers/zach-bryan.webp", palette: ["#0f110f", "#c3ad81", "#a05e3b"], labelColor: "#a05e3b",
    tracks: ["Fear & Fridays (poem)", "Overtime", "Summertime's Close", "East Side of Sorrow", "Hey Driver", "Fear and Fridays", "Ticking", "Holy Roller", "Jake’s Piano / Long Island", "El Dorado", "I Remember Everything", "Tourniquet", "Spotless", "Tradesman", "Smaller Acts", "Oklahoman Son"],
  },
  {
    id: "the-great-american-bar-scene", title: "The Great American Bar Scene", artist: "Zach Bryan", year: 2024, coverPath: "/content/covers/the-great-american-bar-scene.webp", palette: ["#ba4b4a", "#f2ece0", "#c26560"], labelColor: "#c26560",
    tracks: ["Lucky Enough (poem)", "Mechanical Bull", "The Great American Bar Scene", "28", "American Nights", "Oak Island", "Purple Gas", "Boons", "The Way Back", "Memphis; The Blues", "Like Ida", "Bass Boat", "Better Days", "Towers", "Sandpaper", "Northern Thunder", "Funny Man", "Pink Skies", "Bathwater"],
  },
  {
    id: "young-manhood", title: "Young Manhood & Other Donatable Organs", artist: "Zach Bryan", year: 2026, coverPath: "/content/covers/young-manhood.webp", palette: ["#dfe7ec", "#363d2d", "#595f34"], labelColor: "#595f34",
    tracks: ["Lodi When", "Robot Killed the Working Man", "Lies", "Dog Days", "Backwards", "Plainsman", "Is the Blue Tangled in You?", "You’ll Get By"],
  },
  {
    id: "idols", title: "Idols (Complete)", artist: "YUNGBLUD", year: 2026, coverPath: "/content/covers/idols.webp", palette: ["#f9f9f9", "#0e0e0e", "#fcfcfc"], labelColor: "#fcfcfc",
    pressing: { name: "Clear", detail: "LP", style: "clear", colors: ["#dfe6e8"], source: "https://thesoundofvinyl.com/products/idols-complete-clear-vinyl" },
    tracks: ["Hello Heaven, Hello", "Idols Pt. I", "Lovesick Lullaby", "Zombie", "The Greatest Parade", "Change", "Monday Murder", "Ghosts", "Fire", "War", "Idols Pt. II", "Supermoon", "I Need You (To Make The World Seem Fine)", "The Postman", "Zombie", "Time", "War Pt. II", "Blueberry Hill", "Suburban Requiem"],
  },
  {
    id: "four", title: "FOUR (The Ultimate Edition)", artist: "One Direction", year: 2014, coverPath: "/content/covers/four.webp", palette: ["#0c0c0e", "#f9f9f9", "#777576"], labelColor: "#777576",
    pressing: { name: "Translucent red", detail: "2LP, limited deluxe", style: "clear", colors: ["#c3121c"], source: "https://www.urbanoutfitters.com/shop/one-direction-four-deluxe-limited-2xlp" },
    tracks: ["Steal My Girl", "Ready to Run", "Where Do Broken Hearts Go", "18", "Girl Almighty", "Fool's Gold", "Night Changes", "No Control", "Fireproof", "Spaces", "Stockholm Syndrome", "Clouds", "Change Your Ticket", "Illusion", "Once in a Lifetime", "Act My Age"],
  },
  {
    id: "stick-season", title: "Stick Season (Forever)", artist: "Noah Kahan", year: 2024, coverPath: "/content/covers/stick-season.webp", palette: ["#978263", "#1a1816", "#b1a086"], labelColor: "#b1a086",
    pressing: { name: "Bone", detail: "Indie exclusive 3LP of the We’ll All Be Here Forever edition", style: "solid", colors: ["#e6dcc4"], source: "https://www.turntablelab.com/products/noah-kahan-stick-season-indie-exclusive-colored-vinyl-vinyl-3lp" },
    tracks: ["Northern Attitude", "Stick Season", "All My Love", "She Calls Me Back", "Come Over", "New Perspective", "Everywhere, Everything", "Orange Juice", "Strawberry Wine", "Growing Sideways", "Halloween", "Homesick", "Still", "The View Between Villages", "Your Needs, My Needs", "Dial Drunk", "Paul Revere", "No Complaints", "Call Your Mom", "You’re Gonna Go Far", "The View Between Villages (Extended)", "Forever", "Dial Drunk", "Call Your Mom", "She Calls Me Back", "Northern Attitude", "Everywhere, Everything", "Homesick", "You’re Gonna Go Far", "Paul Revere"],
  },
  {
    id: "busyhead", title: "Busyhead", artist: "Noah Kahan", year: 2019, coverPath: "/content/covers/busyhead.webp", palette: ["#fcd849", "#0d1c21", "#eabc1b"], labelColor: "#eabc1b",
    pressing: { name: "Bright yellow", detail: "LP, store exclusive", style: "solid", colors: ["#f6d21e"], source: "https://www.umusic.ca/products/busyhead-vinyl-yellow" },
    tracks: ["False Confidence", "Mess", "Hurt Somebody", "Young Blood", "Busyhead", "Cynic", "Save Me", "Sink", "Tidal", "Carlo's Song"],
  },
  {
    id: "aalas-ka-pedh", title: "Aalas Ka Pedh", artist: "The Local Train", year: 2015, coverPath: "/content/covers/aalas-ka-pedh.webp", palette: ["#100e3f", "#f2ece0", "#da122c"], labelColor: "#da122c",
    tracks: ["Manzil", "Aaoge Tum Kabhi", "Bandey", "Choo Lo", "Kaisey Jiyun", "Yeh Zindagi Hai", "Dil Mere", "Kaisey Jiyun (Acoustic)", "Yeh Zindagi Hai (Demo)"],
  },
  {
    id: "sincere", title: "Sincere (Deluxe)", artist: "Khalid", year: 2024, coverPath: "/content/covers/sincere.webp", palette: ["#010101", "#f2ece0", "#54413b"], labelColor: "#54413b",
    tracks: ["Personal (feat. Normani)", "Make It Up To You (feat. Ayra Starr)", "Passionate", "MIA (feat. Chlöe)", "Skin", "Faded", "Adore U", "Everything We See", "Altitude", "It's All Good", "Broken", "Dose", "Please Don't Fall In Love With Me", "Breathe (feat. Arlo Parks)", "Ground", "Who's There To Pick Me Up", "Tainted", "Long Way Home", "Heatstroke", "Sincere", "Owe To You", "Decline"],
  },
  {
    id: "all-4-nothing", title: "All 4 Nothing", artist: "Lauv", year: 2022, coverPath: "/content/covers/all-4-nothing.webp", palette: ["#021526", "#ceb7ac", "#ceb7ac"], labelColor: "#ceb7ac",
    pressing: { name: "Ocean blue", detail: "LP, Target exclusive", style: "solid", colors: ["#2f86c4"], source: "https://www.target.com/p/lauv-all-4-nothing-target-exclusive/-/A-86426450" },
    tracks: ["26", "Stranger", "Kids Are Born Stars", "Molly in Mexico", "All 4 Nothing (I’m So in Love)", "Stay Together", "Summer Nights", "Time After Time", "Hey Ari", "Better Than This", "Bad Trip", "I (Don’t) Have a Problem", "First Grade"],
  },
  {
    id: "piss-in-the-wind", title: "Piss in the Wind", artist: "Joji", year: 2026, coverPath: "/content/covers/piss-in-the-wind.webp", palette: ["#0e100c", "#e5594c", "#e5594c"], labelColor: "#e5594c",
    pressing: { name: "Orange Crush Black Wave", detail: "LP, Urban Outfitters exclusive", style: "wave", colors: ["#f26a1b", "#120c0a"], source: "https://www.urbanoutfitters.com/shop/joji-piss-in-the-wind-uo-exclusive-lp" },
    tracks: ["PIXELATED KISSES", "Cigarette", "Last of a Dying Breed", "LOVE YOU LESS", "If It Only Gets Better", "Love Me Better", "Piece of You", "Hotel California", "Tarmac", "Forehead Touch the Ground", "Past Won't Leave My Bed", "Fade to Black", "CAN'T SEE SH*T IN THE CLUB", "Sojourn", "DYKILY", "Rose Colored", "Silhouette Man", "Fragments", "Horses to Water", "Strange Home", "Dior"],
  },
  {
    id: "harrys-house", title: "Harry's House", artist: "Harry Styles", year: 2022, coverPath: "/content/covers/harrys-house.webp", palette: ["#c6a375", "#2a333c", "#b38a5e"], labelColor: "#b38a5e",
    pressing: { name: "Sea glass green", detail: "180g LP, limited", style: "clear", colors: ["#8fd3bd"], source: "https://vinyl.com/products/harry-styles-harrys-house-limited-sea-glass-colored-vinyl" },
    tracks: ["Music For a Sushi Restaurant", "Late Night Talking", "Grapejuice", "As It Was", "Daylight", "Little Freak", "Matilda", "Cinema", "Daydreaming", "Keep Driving", "Satellite", "Boyfriends", "Love Of My Life"],
  },
  {
    id: "harry-styles", title: "Harry Styles", artist: "Harry Styles", year: 2017, coverPath: "/content/covers/harry-styles.webp", palette: ["#d4b08e", "#141112", "#9b6846"], labelColor: "#9b6846",
    pressing: { name: "White", detail: "LP, official store exclusive", style: "solid", colors: ["#f1eee6"], source: "https://hitsdailydouble.com/news&id=305932" },
    tracks: ["Meet Me in the Hallway", "Sign of the Times", "Carolina", "Two Ghosts", "Sweet Creature", "Only Angel", "Kiwi", "Ever Since New York", "Woman", "From the Dining Table"],
  },
  {
    id: "fine-line", title: "Fine Line", artist: "Harry Styles", year: 2019, coverPath: "/content/covers/fine-line.webp", palette: ["#050204", "#c1e0e6", "#2cb2d5"], labelColor: "#2cb2d5",
    pressing: { name: "Black and white splatter", detail: "180g 2LP, indie exclusive", style: "splatter", colors: ["#f0eee8", "#101012"], source: "https://towerrecords.com/products/styles-harry-fine-line-limited-edition-black-white-splatter" },
    tracks: ["Golden", "Watermelon Sugar", "Adore You", "Lights Up", "Cherry", "Falling", "To Be So Lonely", "She", "Sunflower, Vol. 6", "Canyon Moon", "Treat People With Kindness", "Fine Line"],
  },
  {
    id: "the-great-impersonator", title: "The Great Impersonator", artist: "Halsey", year: 2024, coverPath: "/content/covers/the-great-impersonator.webp", palette: ["#e4cfad", "#030202", "#e2b54e"], labelColor: "#e2b54e",
    pressing: { name: "Gold and white with black splatter", detail: "2LP, 1,500 copies", style: "splatter", colors: ["#f1ece0", "#cf9f35", "#121012"], source: "https://blood-records.co.uk/products/halsey" },
    tracks: ["Only Living Girl in LA", "Ego", "Dog Years", "Letter to God (1974)", "Panic Attack", "The End", "I Believe in Magic", "Letter to God (1983)", "Hometown", "I Never Loved You", "Darwinism", "Lonely Is the Muse", "Arsonist", "Life of the Spider (draft)", "Hurt Feelings", "Lucky", "Letter to God (1998)", "The Great Impersonator"],
  },
  {
    id: "traveller", title: "Traveller", artist: "Chris Stapleton", year: 2015, coverPath: "/content/covers/traveller.webp", palette: ["#767676", "#f2ece0", "#f0f0f0"], labelColor: "#f0f0f0",
    pressing: { name: "Translucent ruby", detail: "2LP, 10th anniversary", style: "clear", colors: ["#8e0f24"], source: "https://shop.chrisstapleton.com/products/traveller-10-year-anniversary-vinyl-translucent-ruby" },
    tracks: ["Traveller", "Fire Away", "Tennessee Whiskey", "Parachute", "Whiskey and You", "Nobody to Blame", "More of You", "When the Stars Come Out", "Daddy Doesn't Pray Anymore", "Might As Well Get Stoned", "Was It 26", "The Devil Named Music", "Outlaw State of Mind", "Sometimes I Cry"],
  },
  {
    id: "hit-me-hard-and-soft", title: "Hit Me Hard and Soft", artist: "Billie Eilish", year: 2024, coverPath: "/content/covers/hit-me-hard-and-soft.webp", palette: ["#0b1829", "#86897d", "#133854"], labelColor: "#133854",
    pressing: { name: "Blue and red", detail: "LP, first anniversary edition", style: "marble", colors: ["#1746b8", "#c8202c", "#0c2468"], source: "https://vinyl.com/products/billie-eilish-hit-me-hard-and-soft-2" },
    tracks: ["SKINNY", "LUNCH", "CHIHIRO", "BIRDS OF A FEATHER", "WILDFLOWER", "THE GREATEST", "L’AMOUR DE MA VIE", "THE DINER", "BITTERSUITE", "BLUE", "HIT ME HARD AND SOFT"],
  },
  {
    id: "uns", title: "Uns", artist: "Bharat Chauhan", year: 2026, coverPath: "/content/covers/uns.webp", palette: ["#2b261e", "#eec975", "#b8753b"], labelColor: "#b8753b",
    tracks: ["Chann Chadheya", "Daag", "Hum Aur Tum", "Kareeb", "Ghamzada", "Bazaar (feat. Seedhe Maut)", "Mujhsa Agar Mile", "Payaam", "Cinema Chowk", "Charaag", "Summer Coat", "Meri Maaye"],
  },
];
