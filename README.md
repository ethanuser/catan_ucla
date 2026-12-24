# Westwood

A Catan-style hex game played on a real aerial photo of UCLA. 1 to 8 players, online, with bots for empty seats. No accounts: open a room, send the link.

## Play on this computer

```bash
npm install
npm run dev
```

Then open http://localhost:8787. To try a second person in the same browser, add `?as=2` to the address.

## Put it online for free

It runs on Cloudflare Workers with one Durable Object per room, which the free plan covers.

**From GitHub (publishes again on every push):** in the [Cloudflare dashboard](https://dash.cloudflare.com), open Workers & Pages, create an application, import this repository and keep the name `westwood`. Leave the build command empty and the deploy command as `npx wrangler deploy`.

**From this folder:** run `npx wrangler login` once, then `npm run deploy`.

Either way you get an address like `https://westwood.YOURNAME.workers.dev`. To change it, edit `name` in `wrangler.jsonc`; the name in the dashboard must match.

**Free limits** (checked December 2026): 100,000 requests and 13,000 GB-s of Durable Object time a day. Rooms sleep while nothing happens, so a night with friends uses a small part of that. Past a limit, the game stops until the next day (midnight UTC) and nothing is charged. See [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/).

**Only for one night, with no account:** keep `npm run dev` running, and in a second terminal run `npx cloudflared tunnel --url http://localhost:8787`. It prints a temporary public link that works while your computer stays awake.

## Rules in one minute

Catan rules, new names. The full table is behind the `?` button in the game.

| Catan | Here |
| --- | --- |
| Brick, lumber, wool, grain, ore | Coffee, Spirit, Swipes, Books, Research |
| Road, settlement, city | Walk, dorm, landmark |
| Desert, robber | Under construction, the Trojan |
| Development card, knight | BruinCard, Joe Bruin |
| Largest army, longest road | The Den, Longest Bruin Walk |
| Road building, year of plenty, monopoly | BruinBus, Activities Fair, First Pass |
| Harbors | Bus stops |

Three additions, all small:

- **8-Clap:** roll an 8 and you take a bonus Spirit. Can be turned off.
- **Bot skill:** Easy, Medium (the default) or Hard, in the lobby or in Settings. The host can change it mid-game.
- **Passing period:** off unless the host turns it on. With 5 or more players, raise your hand to build at the end of someone else's turn. This keeps big games moving.
- **Friendly Trojan:** optional. The Trojan can't hit anyone still on 2 points.

Tap a glowing spot, then tap the button that pops up to build there. Settings (top left) can turn that second tap off.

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
| `src/room.js`, `src/worker.js` | Rooms, seats, reconnecting, and the Cloudflare part |
| `test/` | `npm test`, or `npm run sim` to have bots play many games |

To change a joke or a place, edit `places.js`. Coordinates decide which piece of the aerial photo is used.

## Credits

- Aerial photo: USDA NAIP, May 2024, public domain.
- Place locations: OpenStreetMap contributors, ODbL. Icons: Lucide, ISC.
- Campus photos: Wikimedia Commons contributors, each credited in the game under Photo credits and in `public/game/photos.js`.
- Sound effects: made for this game with GPT-6.3 Astra. The dice and the 8-Clap are generated in `public/js/sound.js`.
- A fan project for friends. Not affiliated with or endorsed by UCLA or Catan.
