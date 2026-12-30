# Westwood

A Catan-style hex game played on a real aerial photo of UCLA. 1 to 8 players, online, with bots for empty seats. No accounts: open a room, send the link.

**Play it: https://westwood-game.pages.dev** (friends only, so it asks for a password)

![A game in progress on the campus map](docs/game.jpg)

| A trade offer | The lobby | On a phone |
| --- | --- | --- |
| ![A bot offers a trade](docs/trade.jpg) | ![Choosing the map, rules and bot skill](docs/lobby.jpg) | <img src="docs/phone.jpg" alt="The same game on a phone" width="180"> |

## Play on this computer

```bash
npm install
npm run dev
```

Then open http://localhost:8787. To try a second person in the same browser, add `?as=2` to the address.

## Put it online for free

It runs on Cloudflare's free plan in two parts, both published by one command:

```bash
npm run deploy
```

- **The site** (`wrangler.jsonc`, `functions/`) is a Cloudflare Pages project, `westwood-game`. It asks for the password and passes room traffic on.
- **The game server** (`worker.jsonc`, `src/`) is a Worker with one Durable Object per room. It has no public address of its own.

Pushing to GitHub does not publish; the command above does.

**Your own copy:** run `npx wrangler login`, change `name` in `wrangler.jsonc` to a free name, create the project with `npx wrangler pages project create NAME`, then set its two secrets before you deploy:

```bash
npx wrangler pages secret put SITE_PASSWORD
```

```bash
npx wrangler pages secret put SESSION_SECRET
```

`SITE_PASSWORD` is what friends type (capitals don't matter). `SESSION_SECRET` is any long random string. To change the password later, set it again and deploy; everyone then signs in again. `npm run dev` has no password.

**Free limits** (checked December 2026): 100,000 requests, 100,000 saved rows and 13,000 GB-s of Durable Object time a day, shared by everything in your Cloudflare account. A game uses roughly 700 to 1,000 rows, so rows run out first, after 100 games or more. Games against bots only use none. Rooms sleep while nothing happens, so a night with friends uses a small part of that. Past a limit, the game stops until the next day (midnight UTC) and nothing is charged. See [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/).

**Only for one night, with no account:** keep `npm run dev` running, and in a second terminal run `npx cloudflared tunnel --url http://localhost:8787`. It prints a temporary public link that works while your computer stays awake.

## Rules in one minute

Catan rules, new names. The `?` button in the game opens them as a card you can move, resize or pop out into its own window.

| Catan | Here |
| --- | --- |
| Brick, lumber, wool, grain, ore | Coffee, Spirit, Swipes, Books, Research |
| Road, settlement, city | Walk, dorm, landmark |
| Desert, robber | Under construction, the Trojan |
| Development card, knight | BruinCard, Joe Bruin |
| Largest army, longest road | The Den, Longest Bruin Walk |
| Road building, year of plenty, monopoly | BruinBus, Activities Fair, First Pass |
| Harbors | Bus stops |

Small additions:

- **8-Clap:** roll an 8 and you take a bonus Spirit. Can be turned off.
- **Bot skill:** Easy, Medium (the default) or Hard, in the lobby or in Settings. The host can change it mid-game.
- **Bots only, no server:** when everyone else at the table is a bot, the game runs in your browser. It survives a refresh and a dropped connection, stays on that device, and friends can't join it halfway.
- **Bot speed:** Normal, Fast or Instant, in the same places. Bots still give people time to answer a trade.
- **Passing period:** off unless the host turns it on. With 5 or more players, raise your hand to build at the end of someone else's turn. This keeps big games moving.
- **Show me:** the rule book can play its trickier steps on a small board, using the real rules (`public/js/scenes.js`).
- **Map size:** 19, 30, 44 or 61 hexes. The host can go larger than the player count needs.
- **Trading:** you can only ask for cards someone has, and anyone without them says no automatically.
- **Friendly Trojan:** optional. The Trojan can't hit anyone still on 2 points.

### Rivalry Week, an optional expansion

The rules of Cities & Knights with campus names, usually played to 13 points.

- **Goods:** landmarks earn Grants, Pennants or Tickets instead of a second card on three kinds of hex.
- **Programs:** Academics, Athletics and Arts have five levels each, paid for with those goods. Level 3 gives a lasting bonus, level 4 a flagship worth 2 more points.
- **Guards:** three ranks that stand on corners, block the way, push each other aside and chase the Trojan off. They need to be put on duty with a Books card.
- **Game day:** a third die brings the rivals closer. When they arrive there is one for every landmark, against everyone's guards on duty. Enough guards and whoever helped most gets a pin worth a point. Too few and whoever helped least loses a landmark.
- **Perk cards:** the same die deals them from three decks, 54 cards in all, to players whose level is high enough.

| Cities & Knights | Here |
| --- | --- |
| Paper, coin, cloth | Pennants, Grants, Tickets |
| Science, politics, trade | Athletics, Academics, Arts |
| Metropolis | Flagship |
| Barbarians, barbarian attack | Rivals, game day |
| Basic, strong, mighty knight | Guard, senior guard, captain |
| Defender of Catan | Bear Defender pin |
| City wall | Lockers |
| Progress cards | Perk cards, matched one by one on the in-game Names page |

The rules follow the Cities & Knights rulebook. Turning Rivalry Week on switches the 8-Clap off, since that is a house rule. The host can turn it and the other house rules back on.

With 5 or more players it uses the official paired turns from the 5-6 player extension: after each turn, the third player down the list also builds, without rolling or trading with players. The host can switch that off. Tables of 7 and 8 are beyond any official rules and play the same way.

### Building

Tap a glowing spot, then tap the button that pops up to build there. Settings (top left) can turn that second tap off. After building you have 8 seconds to take it back (Z), up to three times a turn, unless someone else has moved since.

Point at a free corner to see which cards a dorm there would earn and how often. On a phone, tap the corner when you can place a dorm. Point at a build button to see which cards you still need, and tap it to start a trade asking for them.

The board grows with the table: 19 hexes for up to 4 players, 30 for 5 or 6, 44 for 7 or 8.

## Where things are

| | |
| --- | --- |
| `public/game/engine.js` | All the rules. No browser or server code, so it is easy to test |
| `public/game/bots.js` | How bots decide |
| `public/game/places.js` | Every campus place: name, coordinates, resource, one-line joke |
| `public/game/theme.js` | Names, icons and colors of resources, cards and pieces |
| `public/js/` | The page: board drawing, table, lobby, sounds |
| `public/audio/` | The sound effects. Replace a file, keep its name, and the game uses it |
| `public/game/room.js`, `src/worker.js` | Rooms, seats, reconnecting, and the Cloudflare part |
| `public/js/local.js` | Runs a room in the page itself, for games against bots only |
| `test/` | `npm test`, or `npm run sim` to have bots play many games |

To change a joke or a place, edit `places.js`. Coordinates decide which piece of the aerial photo is used.

## Credits

- Aerial photo: USDA NAIP, May 2024, public domain.
- Place locations: OpenStreetMap contributors, ODbL. Icons: Lucide, ISC.
- Campus photos: Wikimedia Commons contributors, each credited in the game under Photo credits and in `public/game/photos.js`.
- Sound effects: made for this game with GPT-6.3 Astra. The dice and the 8-Clap are generated in `public/js/sound.js`.
- A fan project for friends. Not affiliated with or endorsed by UCLA or Catan.
