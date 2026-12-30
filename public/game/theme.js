// Words, colors and icons that turn the rules into UCLA. Change these to re-skin the game.

// Resource colors tint the hexes and cards; icons are 24px strokes (Lucide, ISC).
export const RESOURCE = {
  coffee: { name: "Coffee", color: "#8a5230", ink: "#fff", icon: "coffee" },
  spirit: { name: "Spirit", color: "#f2b400", ink: "#3b2a00", icon: "megaphone" },
  swipes: { name: "Swipes", color: "#d9542b", ink: "#fff", icon: "utensils" },
  books: { name: "Books", color: "#2774ae", ink: "#fff", icon: "book" },
  research: { name: "Research", color: "#1f8a70", ink: "#fff", icon: "flask" },
  construction: { name: "Construction", color: "#8b8f97", ink: "#fff", icon: "cone" },
  // Goods, only in Rivalry Week. They are paper cards in the color of the program they grow.
  grants: { name: "Grants", color: "#f6efdc", ink: "#1f66c4", icon: "scroll" },
  pennants: { name: "Pennants", color: "#f6efdc", ink: "#157a44", icon: "pennant" },
  tickets: { name: "Tickets", color: "#f6efdc", ink: "#7d33c4", icon: "ticket" },
};

export const PIECE = {
  walk: { name: "Walk", icon: "walk", worth: "" },
  dorm: { name: "Dorm", icon: "dorm", worth: "1 point" },
  landmark: { name: "Landmark", icon: "landmark", worth: "2 points" },
  card: { name: "BruinCard", icon: "idcard", worth: "" },
  guard: { name: "Guard", icon: "shield", worth: "" },
  promote: { name: "Promotion", icon: "up", worth: "" },
  duty: { name: "Guard duty", icon: "clock", worth: "" },
  locker: { name: "Lockers", icon: "locker", worth: "" },
  program: { name: "Program level", icon: "up", worth: "" },
};
export const RANK = ["", "Guard", "Senior guard", "Captain"]; // each counts for as much as its rank

// Rivalry Week's programs. levels: a name for each. third: what level 3 lets you do for the rest of the game.
export const PROGRAM = {
  academics: { name: "Academics", icon: "book", levels: ["Study Group", "Tutoring Center", "Honors Program", "Research Institute", "Number 1 Public"], third: "Your senior guards can be promoted to captain" },
  athletics: { name: "Athletics", icon: "medal", levels: ["Intramurals", "Club Team", "Varsity", "Conference Champs", "National Champs"], third: "Whenever a roll other than a 7 brings you nothing, take any 1 resource" },
  arts: { name: "Arts", icon: "palette", levels: ["Open Mic", "Student Show", "Box Office", "Gallery Night", "World Tour"], third: "The bank trades you 2:1 for Grants, Pennants and Tickets" },
};

// sound: the clip that plays, when it isn't named after the card.
export const PERK = {
  credit: { name: "Scholarship", program: "athletics", icon: "bolt", what: "The next level you buy this turn costs 1 less." },
  lockers: { name: "Free Lockers", program: "athletics", icon: "locker", sound: "locker", what: "Put lockers in one of your landmarks for free." },
  haul: { name: "Study Hall", program: "athletics", icon: "book", sound: "hours", what: "Take 2 Books for every Books hex you have a building on." },
  donor: { name: "Big Donor", program: "athletics", icon: "landmark", what: "Turn a dorm into a landmark for only 2 Research and 1 Books." },
  labs: { name: "Sports Science", program: "athletics", icon: "flask", what: "Take 2 Research for every Research hex you have a building on." },
  rooms: { name: "Jersey Swap", program: "athletics", icon: "swap", what: "Swap the numbers of any two hexes, except 2, 6, 8 and 12." },
  key: { name: "Game Plan", program: "athletics", icon: "dice", what: "Play it before you roll: choose what both number dice show." },
  bus: { name: "BruinBus", program: "athletics", icon: "bus", what: "Place 2 walks for free." },
  mentor: { name: "Coach's Pick", program: "athletics", icon: "up", sound: "walkon", what: "Promote up to 2 of your guards for free, one rank each." },
  joe: { name: "Joe Bruin", program: "academics", icon: "paw", sound: "bruin", what: "Move the Trojan and take a card from everyone with a building there." },
  transfer: { name: "Transfer Student", program: "academics", icon: "swap", what: "Someone gives up a guard of their choice, and you post one of the same rank." },
  detour: { name: "Detour", program: "academics", icon: "cone", what: "Remove a walk with a loose end. If it's yours, place it again for free." },
  drill: { name: "Fire Drill", program: "academics", icon: "flame", what: "Send away someone else's guard who stands on one of your walks." },
  quiz: { name: "Pop Quiz", program: "academics", icon: "pencil", what: "Everyone with at least as many points as you gives up half their cards." },
  scout: { name: "Peer Review", program: "academics", icon: "eye", what: "Look at someone's perk cards and take one." },
  bonfire: { name: "Midnight Yell", program: "academics", icon: "megaphone", sound: "crowd", what: "All your guards go on duty for free." },
  homecoming: { name: "Commencement", program: "academics", icon: "gift", sound: "tailgate", what: "Everyone with more points than you gives you 2 cards of their choice." },
  meet: { name: "Swap Meet", program: "arts", icon: "swap", what: "Once with each other player this turn, offer one of your resources. They must give you a Grant, Pennant or Ticket for it if they have one, and they pick which." },
  backstage: { name: "Backstage Pass", program: "arts", icon: "idcard", sound: "mic", what: "Look at the hand of someone with more points than you and take 2 cards." },
  truck: { name: "Food Truck", program: "arts", icon: "truck", what: "Park it on a hex you have a building on. The bank trades you that card 2:1, and it's worth 1 point until someone else plays one." },
  rush: { name: "Student Rush", program: "arts", icon: "tag", what: "Pick a card. The bank trades it to you 2:1 for the rest of this turn." },
  flyers: { name: "Flyer Blitz", program: "arts", icon: "megaphone", what: "Name a resource. Everyone gives you 2 of it, if they have it." },
  soldout: { name: "Sold Out", program: "arts", icon: "ticket", what: "Name Grants, Pennants or Tickets. Everyone gives you 1, if they have it." },
};
export const PRIZE = {
  nobel: { name: "Nobel Prize", program: "academics", icon: "medal" },
  title: { name: "NCAA Title", program: "athletics", icon: "trophy" },
};

export const CARDS = {
  joe: { name: "Joe Bruin", icon: "paw", what: "Chase the Trojan to another hex and take a card. Three of these win The Den.", photo: "joe" },
  bus: { name: "BruinBus", icon: "bus", what: "Place 2 walks for free.", photo: "wilson" },
  fair: { name: "Activities Fair", icon: "gift", what: "Free stuff! Take any 2 cards from the bank.", photo: "dickson" },
  pass: { name: "First Pass", icon: "ticket", what: "You enroll first. Name a resource and take everyone's.", photo: "young" },
};

export const HONOR = {
  natty: { name: "NCAA Title", photo: "pauley" },
  nobel: { name: "Nobel Prize", photo: "boelter" },
  spring: { name: "Spring Sing Win", photo: "tennis" },
  pyramid: { name: "Pyramid of Success", photo: "drake" },
  bear: { name: "Rubbed the Bear's Paw", photo: "janss" },
};

export const AWARD = {
  den: { name: "The Den", icon: "paw", what: "Most Joe Bruins played, at least 3. Worth 2 points." },
  longest: { name: "Longest Bruin Walk", icon: "walk", what: "Longest unbroken walk, at least 5. Worth 2 points." },
};

// Seats take these in order, and anyone can pick another that no other person has.
export const SEAT = [
  { name: "Red", color: "#e02b2b", ink: "#fff" },
  { name: "Blue", color: "#1e63ff", ink: "#fff" },
  { name: "Orange", color: "#ff7a1a", ink: "#2a1000" },
  { name: "Green", color: "#27b83f", ink: "#04240a" },
  { name: "Yellow", color: "#ffe11a", ink: "#2b2600" },
  { name: "Brown", color: "#63391b", ink: "#fff" },
  { name: "Black", color: "#23262e", ink: "#fff" },
  { name: "White", color: "#f7f7f2", ink: "#222" },
  { name: "Purple", color: "#8c4bff", ink: "#fff" },
  { name: "Mystic Blue", color: "#55cbff", ink: "#04283a" },
  { name: "Pink", color: "#ff5fae", ink: "#3d0020" },
  { name: "Bronze", color: "#a65a35", ink: "#fff" },
  { name: "Silver", color: "#abb3bd", ink: "#1d232b" },
  { name: "Gold", color: "#d1a81f", ink: "#2e2200" },
];

// Quick chat, all things people have actually shouted.
export const SHOUTS = ["Go Bruins!", "8-clap!", "Fight! Fight! Fight!", "Trade?", "It's a bit of a walk", "See you at Powell", "Bruin time, 10 late", "Boo Trojans"];

// Icon paths in the kit's format: 24px box, 2px strokes.
export const ICONS = {
  coffee: '<path d="M10 2v2M14 2v2M6 2v2"/><path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/>',
  megaphone: '<path d="M11 6a13 13 0 0 0 8.4-2.8A1 1 0 0 1 21 4v12a1 1 0 0 1-1.6.8A13 13 0 0 0 11 14H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z"/><path d="M6 14a12 12 0 0 0 2.4 7.2 2 2 0 0 0 3.2-2.4A8 8 0 0 1 10 14M8 6v8"/>',
  utensils: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
  book: '<path d="M12 7v14M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
  flask: '<path d="M14 2v6a2 2 0 0 0 .245.96l5.51 10.08A2 2 0 0 1 18 22H6a2 2 0 0 1-1.755-2.96l5.51-10.08A2 2 0 0 0 10 8V2M6.453 15h11.094M8.5 2h7"/>',
  cone: '<path d="M9.3 6.2h5.4M7.7 12h8.6M6 18h12"/><path d="m5 21 5.2-17.3a1 1 0 0 1 1-.7h1.6a1 1 0 0 1 1 .7L19 21M2 21h20"/>',
  walk: '<circle cx="13" cy="4" r="1.6"/><path d="m8 21 3-6 .5-6L8 11v3M11 15l3 2 1 4M11.500 9l2.500 2.500 3 .5"/>',
  dorm: '<path d="M4 21V9l8-6 8 6v12zM9 21v-5h6v5M9 11h.01M15 11h.01"/>',
  landmark: '<path d="M3 21V8l2.500-4L8 8v13M16 21V8l2.500-4L21 8v13M8 12h8M2 21h20M10.500 21v-4a1.500 1.500 0 0 1 3 0v4M8 9l4-2 4 2"/>',
  idcard: '<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="8" cy="11" r="2"/><path d="M5 16a3 3 0 0 1 6 0M14 10h5M14 14h3"/>',
  paw: '<circle cx="11" cy="4" r="2"/><circle cx="18" cy="8" r="2"/><circle cx="20" cy="16" r="2"/><path d="M9 10a5 5 0 0 1 5 5v3.500a3.500 3.500 0 0 1-6.840 1.045Q6.520 17.480 4.460 16.840A3.500 3.500 0 0 1 5.500 10Z"/>',
  bus: '<path d="M8 6v6M16 6v6M2 12h20M18 18h2a1 1 0 0 0 1-1V8a3 3 0 0 0-3-3H6a3 3 0 0 0-3 3v9a1 1 0 0 0 1 1h2M10 18h4"/><circle cx="8" cy="18" r="2"/><circle cx="16" cy="18" r="2"/>',
  gift: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.500 8a2.500 2.500 0 0 1 0-5C11 3 12 8 12 8s1-5 4.500-5a2.500 2.500 0 0 1 0 5"/>',
  ticket: '<path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2ZM13 5v2M13 17v2M13 11v2"/>',
  trophy: '<path d="M6 9H4.500a2.500 2.500 0 0 1 0-5H6M18 9h1.500a2.500 2.500 0 0 0 0-5H18M4 22h16M10 14.660V17c0 .55-.47.98-.97 1.210C7.850 18.750 7 20.240 7 22M14 14.660V17c0 .55.470.98.970 1.210C16.150 18.750 17 20.240 17 22M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  swords: '<path d="M12 2a7 7 0 0 0-7 7v5l3 2v3h8v-3l3-2V9a7 7 0 0 0-7-7ZM9 11h.01M15 11h.01M12 13v3M12 2V0"/>',
  trojan: '<path d="M5 13a7 7 0 0 1 14 0v3h-4v-2.500h-2V20h-2v-6.500H9V16H5z"/><path d="M12 6V3M7 7.500C8 4.500 9.500 3 12 3s4.500 1 6 3.500"/>',
  helmet: '<path d="M5 13a7 7 0 0 1 14 0v3h-4v-2.500h-2V20h-2v-6.500H9V16H5z"/><path d="M12 6V3M7 7.500C8 4.500 9.500 3 12 3s4.500 1 6 3.500"/>',
  shield: '<path d="M12 22c5-2 8-5 8-10V5l-8-3-8 3v7c0 5 3 8 8 10Z"/><path d="M9 12l2 2 4-4"/>',
  pennant: '<path d="M5 2v20M5 4l16 5.500L5 15"/>',
  locker: '<rect x="4" y="2" width="16" height="20" rx="1.500"/><path d="M12 2v20M7 6h2M7 9h2M15 6h2M15 9h2M9.500 14v2M14.500 14v2"/>',
  truck: '<path d="M2 6h12v11H2zM14 10h4l4 4v3h-8"/><path d="M4.500 9h7M4.500 9v3h7V9"/><circle cx="6.500" cy="18" r="2"/><circle cx="17.500" cy="18" r="2"/>',
  pencil: '<path d="M17 3a2.800 2.800 0 0 1 4 4L7.500 20.500 2 22l1.500-5.500ZM15 5l4 4"/>',
  eye: '<path d="M2 12s3.500-7 10-7 10 7 10 7-3.500 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  flag: '<path d="M5 22V3M5 4c5-3 8 3 14 0v10c-6 3-9-3-14 0"/>',
  brush: '<path d="M4 20c3 0 5-1 5-4a3 3 0 0 0-3-3c-2.500 0-3 2-3 3.500S2.500 19 2 19.500c.5.300 1.200.500 2 .500Z"/><path d="m8.500 12.500 9-9a1.800 1.800 0 0 1 3 0 1.800 1.800 0 0 1 0 3l-9 9"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  medal: '<circle cx="12" cy="15" r="6"/><path d="M8.500 10 5 3h5l2 5 2-5h5l-3.500 7M12 13v4"/>',
  star: '<path d="m12 3 2.700 5.600 6.100.850-4.450 4.300 1.080 6.100L12 16.950 6.570 19.850l1.080-6.100L3.200 9.450l6.100-.850z"/>',
  'next-to': '<path d="M4 12h15M13 6l6 6-6 6"/>',
  curve: '<path d="M2 20h20M3 16.500c5 0 5-12 9-12s4 12 9 12"/>',
  football: '<path d="M4 20C2 10 10 2 20 4c2 10-6 18-16 16ZM8.500 15.500l7-7M9 12l3 3M12 9l3 3"/>',
  tag: '<path d="M3 3h9l9 9-9 9-9-9zM8 8h.01"/>',
  mic: '<rect x="9" y="2" width="6" height="11" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 17v5M8 22h8"/>',
  // The usual hex-game cards, for the page that says what each one is called here.
  brick: '<path d="M3 6h18v12H3zM3 12h18M9 6v6M15 12v6"/>',
  tree: '<path d="M12 2 6 10h3l-5 7h16l-5-7h3zM12 17v5"/>',
  sheep: '<path d="M7 16a3.200 3.200 0 0 1-2-6 3.600 3.600 0 0 1 5-3.500 3.600 3.600 0 0 1 6 1.500M7 16h9M8 16v4M15 16v4"/><path d="M16 8h3.500l1.500 3-2 2.500h-1.500A3 3 0 0 1 16 16"/>',
  wheat: '<path d="M12 22V7M12 7c-1.800-1.500-1.800-3.500 0-5 1.800 1.500 1.800 3.500 0 5ZM12 13c-3 0-4.500-1.500-4.500-4.500 3 0 4.500 1.500 4.500 4.500ZM12 13c3 0 4.500-1.500 4.500-4.500-3 0-4.500 1.500-4.500 4.500ZM12 19c-3 0-4.500-1.500-4.500-4.500 3 0 4.500 1.500 4.500 4.500ZM12 19c3 0 4.500-1.500 4.500-4.500-3 0-4.500 1.500-4.500 4.500Z"/>',
  rock: '<path d="m3 19 3.500-10L12 5l6 4 3 10zM6.500 9l5.500 4 6-4M12 13v6"/>',
  dunes: '<circle cx="16" cy="7" r="3"/><path d="M2 18c4-6 8-6 11-2 2-2.500 5-2.500 9 2M2 21h20"/>',
  pawn: '<circle cx="12" cy="6" r="3.500"/><path d="M9.500 9 7 20h10L14.500 9M5 20h14"/>',
  ship: '<path d="M3 15h18l-3 6H6zM12 15V3M12 4c5 1 7 4 7 8h-7M12 6C8 7 6 9 6 12h6"/>',
  flame: '<path d="M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2-7 2 1 3 2 3 4 1-2 2-5 1-9Z"/>',
  scroll: '<path d="M7 3h12v14a4 4 0 0 1-4 4H5a3 3 0 0 0 3-3V5a2 2 0 0 0-4 0v2h4M12 8h4M12 12h4"/>',
  sword: '<path d="M20 3v4L10 17l-3-3L17 3zM5 12l7 7M8.500 15.500 3 21"/>',
  road: '<path d="M8 3 4 21M16 3l4 18M12 4v3M12 11v3M12 18v3"/>',
  basket: '<path d="M4 10h16l-2 10H6zM8 10l3-6M16 10l-3-6M10 14v3M14 14v3"/>',
  coins: '<circle cx="9" cy="9" r="6"/><path d="M15.500 9.500a6 6 0 1 1-6 6.500"/>',
  anchor: '<circle cx="12" cy="5" r="2.500"/><path d="M12 7.500V21M5 13a7 7 0 0 0 14 0M8 11h8"/>',
  army: '<path d="M4 4l12 12M20 4 8 16M13 19l6-6M5 13l6 6M17 17l3 3M7 17l-3 3"/>',
  popout: '<path d="M10 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/><path d="M15 3h6v6M21 3l-9 9"/>',
  dice: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 8h.01M16 8h.01M8 16h.01M16 16h.01M12 12h.01"/>',
  swap: '<path d="m16 3 4 4-4 4M20 7H4"/><path d="M8 21l-4-4 4-4M4 17h16"/>',
  hand: '<path d="M18 11V6a2 2 0 0 0-4 0v5M14 10V4a2 2 0 0 0-4 0v2M10 10.500V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.800 0-4.500-.860-5.990-2.340l-3.600-3.600a2 2 0 0 1 2.830-2.820L7 15"/>',
  next: '<path d="M5 4v16l10-8zM19 5v14"/>',
  bot: '<path d="M12 8V4H8"/><rect x="4" y="8" width="16" height="12" rx="2"/><path d="M2 14h2M20 14h2"/><path d="M15 13v2M9 13v2"/>',
  crown: '<path d="M11.560 3.270a.5.5 0 0 1 .880 0l2.950 5.600a1 1 0 0 0 1.520.300L21.180 5.500a.5.5 0 0 1 .800.520l-2.830 10.250a1 1 0 0 1-.960.730H5.810a1 1 0 0 1-.960-.730L2.020 6.020a.5.5 0 0 1 .800-.520l4.270 3.670a1 1 0 0 0 1.520-.300zM5 21h14"/>',
  chat: '<path d="M7.900 20A9 9 0 1 0 4 16.100L2 22Z"/>',
  map: '<path d="M14.110 5.550a2 2 0 0 0 1.780 0l3.660-1.830A1 1 0 0 1 21 4.620v12.760a1 1 0 0 1-.550.900l-4.560 2.270a2 2 0 0 1-1.780 0l-4.220-2.110a2 2 0 0 0-1.780 0l-3.660 1.830A1 1 0 0 1 3 19.380V6.620a1 1 0 0 1 .550-.900l4.560-2.270a2 2 0 0 1 1.780 0zM15 5.760v15M9 3.240v15"/>',
  cards: '<rect x="3" y="6" width="12" height="16" rx="2"/><path d="M8 2h10a3 3 0 0 1 3 3v12"/>',
  laptop: '<rect x="4" y="5" width="16" height="11" rx="2"/><path d="M2 19.5h20"/>',
  people: '<circle cx="12" cy="9" r="3.500"/><path d="M5.500 20c0-3.600 2.900-6 6.500-6s6.500 2.400 6.500 6zM6.500 11.500a2.800 2.800 0 1 1 1.200-5M3.800 17H2c0-2.300 1.200-4 3.200-4.700M17.500 11.500a2.800 2.800 0 1 0-1.200-5M20.200 17H22c0-2.300-1.200-4-3.200-4.700"/>',
  down: '<path d="M12 4v16M5 13l7 7 7-7"/>',
  up: '<path d="M12 20V4M5 11l7-7 7 7"/>',
  send: '<path d="m22 2-7 20-4-9-9-4ZM22 2 11 13"/>',
  center: '<circle cx="12" cy="12" r="7"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6"/>',
  shrink: '<path d="M8 3v3a2 2 0 0 1-2 2H3M21 8h-3a2 2 0 0 1-2-2V3M3 16h3a2 2 0 0 1 2 2v3M16 21v-3a2 2 0 0 1 2-2h3"/>',
  clap: '<path d="m11 14-3-3a1.500 1.500 0 0 1 2-2l5 5M9 9 7 7a1.500 1.500 0 0 1 2-2l6 6M13 9l-3-3a1.500 1.500 0 0 1 2-2l6 6V8a1.500 1.500 0 0 1 3 0v6a7 7 0 0 1-12 5l-4-4a1.500 1.500 0 0 1 2-2l1 1M4 3l1 2M2 7h2M8 1v2"/>',
  gear: '<path d="M12.220 2h-.440a2 2 0 0 0-2 2v.180a2 2 0 0 1-1 1.730l-.430.250a2 2 0 0 1-2 0l-.150-.080a2 2 0 0 0-2.730.730l-.220.380a2 2 0 0 0 .730 2.730l.150.100a2 2 0 0 1 1 1.720v.510a2 2 0 0 1-1 1.740l-.150.090a2 2 0 0 0-.730 2.730l.220.380a2 2 0 0 0 2.730.730l.150-.080a2 2 0 0 1 2 0l.430.250a2 2 0 0 1 1 1.730V20a2 2 0 0 0 2 2h.440a2 2 0 0 0 2-2v-.180a2 2 0 0 1 1-1.730l.430-.250a2 2 0 0 1 2 0l.150.080a2 2 0 0 0 2.730-.730l.220-.390a2 2 0 0 0-.730-2.730l-.150-.080a2 2 0 0 1-1-1.740v-.500a2 2 0 0 1 1-1.740l.150-.090a2 2 0 0 0 .730-2.730l-.220-.380a2 2 0 0 0-2.730-.730l-.150.080a2 2 0 0 1-2 0l-.430-.250a2 2 0 0 1-1-1.730V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  bank: '<path d="M3 21h18M5 17h14M6 17v-6M10 17v-6M14 17v-6M18 17v-6"/><path d="M12 3l8 4.500H4z"/>',
  hourglass: '<path d="M5 22h14M5 2h14M17 22v-4.200a2 2 0 0 0-.6-1.400L12 12l-4.400 4.400a2 2 0 0 0-.6 1.400V22M7 2v4.200a2 2 0 0 0 .6 1.400L12 12l4.400-4.400a2 2 0 0 0 .6-1.400V2"/>',
  rulebook: '<path d="M4 19.500v-15A2.500 2.500 0 0 1 6.500 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.500a1 1 0 0 1 0-5H20M8 7h6M8 11h8"/>',
  door: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>',
  camera: '<path d="M14.500 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>',
};
