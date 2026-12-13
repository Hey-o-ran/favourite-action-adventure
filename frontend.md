# Frontend priorities and handoff

This is a working list of frontend ideas, not a commitment to implement every item. Check open GitHub issues and claims before starting work.

## Current work

- [ ] Issue #175: Speed rooms (play with a friend). Check the lobby, waiting room and race table at 320 px and 390 px in English and Chinese in a real browser, and smoke-test a host and guest on the deployed API once backend #133 is live (no browser was available to the agent that built them).
- [ ] Speed rooms: a polling race refreshes the table every second, which is one read per player per second while a race is on. Measure the cost on the live API before adding more players or longer games.
- [ ] Speed rooms: no game-history entry or stats yet, so finished rooms do not appear in the match list or the leaderboard. Needs a decision from the owner on whether rooms count.
- [ ] Speed rooms: no rematch button yet (Blackjack and Landlord have one).

- [ ] Issue #129: Check Liar dice in the signed-in app at 320 px and 390 px in both languages, including the reveal and bot turns.
- [ ] Issue #129: When the backend accepts the liars-dice stats ID, remove the temporary playtime exclusion and verify reporting against the deployed API.
- [ ] Issue #177: Once the backend accepts the `mahjong-four` game ID for statistics, remove the temporary playtime exclusion in `App.tsx`.
- [ ] Issue #119: Once the backend accepts the mahjong game ID for statistics, remove the temporary playtime exclusion and verify reporting against the live API.

- [ ] Issue #109: Check the header balance toggle and bank statement at 320 px and 390 px in English and Chinese in a real browser, then smoke-test against the deployed API (no browser was available).

- [ ] After deployment, check the Landlord tutorial from the signed-in game picker and confirm its What's new entry in both languages (#111).
- [x] Investigate and stabilize the full-suite AdminAbuse preview wait under load; its file passes alone (issue #101). The wait now allows 5 s, and the countdown tests freeze `Date`. The full suite passes (70 files, 1,193 tests).

- [ ] Verify card appearance at phone widths (320 px and 390 px) in English and Chinese in a real browser before merging the card appearance PR (issue #101). No browser was available to the agent that took over this branch, so this is still open.
- [ ] After backend PR Hey-o-ran/battle-bricks-backliners#67 is deployed, smoke-test the player profile page and name links on the live API in both languages (PR #100, issue #95).

- [ ] Check the private blackjack lobby and match at 320 px in both languages before opening the PR, then smoke-test a host and guest on the deployed API (issue #80).
- [x] Improve narrow-screen game finder filters and shortcut touch targets (issue #60). The filters use a two-column layout on small screens; game shortcuts and controls have larger touch targets.
- [x] Landlord, favourites, recent games, a Blackjack guide, and server-settled ranked Slots are present on main.
- [ ] Verify the mobile game finder in a real browser at narrow widths, including long translated labels and keyboard navigation. The current change has not been visually checked in a browser.
- [ ] Player profile page with last-online, rough time labels, clickable player names, and the free-coins wording change (issue #95). Waits for battle-bricks-backliners #56 (last-seen field and profile route).


- [x] Issue #83: Checked the display-name confirmation at 360 px in English and Chinese with a 20-character name in a headless Chrome component harness.
- [ ] Issue #83: Smoke-test the display-name change in the signed-in app against the deployed API, including the confirmation and resulting wallet balance.

- [ ] Verify the deployed update log and Shengji picker in both languages when live access is available.
- [ ] Issue #79: Build and phone-check the signed-in update banner using the update API client.

- [ ] Issue #79: Verify the update banner at a real phone-width viewport in English and Chinese, and run the full suite before opening its PR.
- [x] (Fixed in #161: jsdom tests get an in-memory localStorage when Node's is undefined.) `npm test` in `card-casino/` fails on main: 322 of 1,219 tests in 26 files, all with `window.localStorage` undefined in the test environment (for example `src/abuse.test.ts`). Found while checking issue #114; the same tests fail on untouched main. Fix the test setup before merging anything that needs the full suite to pass. Local workaround on Node 26 (found in #118): Node's own web storage shadows jsdom's, so run `NODE_OPTIONS=--no-experimental-webstorage npx vitest run --pool=forks --poolOptions.forks.minForks=1 --poolOptions.forks.maxForks=3`; with that the full suite passed (79 files, 1,273 tests). The proper fix is probably a `localStorage` setup in the test config, which is a shared file.
- [x] Solo Landlord keeps its own rules. It differs from the server on two edge cases (the two jokers as wings, and a four of a kind as two pairs in an airplane with pairs); the room screen uses a reader ported from the server (`roomReadings` in `landlordRoom.ts`). The owner decided on 2026-12-08 that solo does not adopt the server rules.
- [x] (Fixed: the Blackjack mode buttons now show a pressed state like the Landlord room buttons.) The "Play vs bots / Private blackjack" mode buttons in Blackjack have no visible pressed state (they use `aria-pressed` with no style). The Landlord room screen styles its own; the Blackjack ones could share the same rule (`PrivateBlackjack.tsx`, `index.css`).
- [ ] Landlord rooms show a server refusal (`ILLEGAL_MOVE`) as one translated sentence, not the server's own English text, because every player-facing text needs both languages. If the owner wants the server's reason shown, the backend would need to send a code per reason.
- [x] Landlord PvP room screen (issue #127, backend #83): done. The API side was checked against the deployed API with three test accounts on 2026-12-08 (results in a comment on #127), and the owner clicked through the real screens in three browsers and said they looked good.
- [ ] Check the seven new What's new entries from issue #114 at 320 px and 390 px in English and Chinese, and confirm the wording matches the live app (bank statement, display name, profiles, daily bonus, forgot password, card appearance, private blackjack stakes).

## Candidate next features

Game features come first for now. Each new game must be popular and well known, and must use a mechanic the site doesn't have yet (see `AGENTS.md`). The owner picks which game is built next.

- [x] Snake (arcade, real-time): ported into `card-casino/` as a free game with no money involved (issue #118). `snake.html` at the repo root is still untracked; the owner can delete it now that the port exists.
- [ ] Snake (#118): check swipe, the on-screen arrows (they only show on touch devices) and the keybind buttons on a real phone. A headless Chrome harness at 320 px and 390 px in English and Chinese showed no overflow, but headless Chrome has no touch pointer, so the arrows were not visible.
- [x] Snake follow-up: an "Arcade games" category in the game filters, with Snake moved into it (issue #122, stacked on PR #120). Roulette and Slots stay in "Non-card games".
- [x] Snake modes Portal, Poison and Cheese (issue #143). The owner chose all three on 2026-12-08; no sound, by the owner's decision.
- [x] Six more Snake modes: Twin, Winged, Yin Yang, Peaceful, Statue and Cactus (issue #146, stacked on #143).
- [ ] Snake modes (#143, #146): the rules and numbers are my own simple versions, not Google's (Google publishes none and fan sources disagree): poison takes 2 cells, cheese shows after every 4 fruit for 40 moves for 3 points, portals stay put, winged fruit hops every 3 moves, Peaceful is won at 100 fruit, a Yin Yang snake mirrors you and stays put at an edge. Tune them in `snakeRules.ts`. Key, Dimension and Sokoban are not built: their rules are too vague, so the owner needs to say how they should work.
- [ ] Snake (#118): the shared settings panel says "Changes apply from the next match." For Snake that reads oddly ("game" would fit); make that note generic or let a schema override it.
- [ ] Snake (#118): its popularity rank is 3, placed between Landlord and Klondike, and the ranks of games at 3 or lower moved down by one. This is an estimate, so the owner may want to review it.
- [ ] Liar's Dice: dice, bluffing and hidden rolls, with bots for solo play. The site has no dice or bluffing game yet.
- [ ] Mahjong solitaire: matching tiles in a layout. The site has no tile game yet, so it needs a new tile component.
- [ ] Cribbage: card pegging on a scoring board. Its pegging and counting are different from rummy and crazy eights.
- [ ] Battleship: turn-based guessing on hidden grids. It is a candidate for the first PvP game, after the private room design and backend work exist.
- [ ] More guided first-game tutorials, starting with another game after checking which players find difficult. Follow the existing optional Blackjack guide and support both languages.
- [ ] Issue #116: Check the badges on your own profile at 320 px and 390 px in English and Chinese in a real browser, including the "New" marks and long translated names (no browser was available to the agent that built them).
- [ ] Badges: unlock wiring. Badges are cosmetic for now; connect each badge to its shop item once the shop screen (F9) and locked items (F10) exist.
- [ ] Practice experience: make the distinction between practice coins and ranked Slots clearer throughout the interface. Confirm the desired flow and wallet behavior before changing it.
- [ ] Broader mobile and accessibility pass across individual game tables, including overflow, touch targets, focus order, and reduced motion.

- [ ] Personal statistics dashboard: build on existing per-game records with trends, favourite games, personal bests and play time. Explain which results are browser-reported and avoid presenting them as verified.
- [ ] Friends and sharing: explore a friends list and ways to invite or share with friends. Coordinate account, privacy and backend requirements before designing flows.
- [ ] Locations and travel: post-login venue picker, a map to travel between venues, per-venue themes. Split into parts in issue #105 (see "Venues and travel" below).
- [ ] Friends and sharing: explore a friends list and ways to invite or share with friends. Coordinate account, privacy and backend requirements before designing flows.
- [ ] Card cosmetics: card-front and card-back preferences shipped in #103. Still open: unlocks through the shop (issue #105, part F10) and a phone check of the saved styles (see the card-appearance item under "Current work").
- [ ] Currency presentation: explore the planned Blibbucks, Bintar and Gigglebucks denominations. Confirm their relationship to existing practice and ranked balances before displaying or converting them.
- [ ] Expand the game catalogue with well-known board, card or arcade games; agree the first game and its rules before implementation. Candidates (owner to pick one first):
  - [ ] Hearts (card game). Reuses the existing card code.
  - [ ] Cribbage (card game). Reuses the existing card code.
  - [ ] Craps (casino dice). Fits the casino group.
  - [ ] Sic Bo (casino dice). Fits the casino group, simpler rules than Craps.
  - [ ] Connect Four (board game). Simple rules and a good first PvP candidate.
  - [ ] Battleship (board game). Simple rules and a good PvP candidate.
  - [x] Snake (arcade). Shipped in #118.
- [ ] Competitive events or tournaments: only consider these after server-authoritative game results and wallet settlement are available for the relevant games. Clearly distinguish ranked standings from practice statistics.
- [ ] Issue #83: Finish the display-name screen, confirmation, translations, and narrow-width checks using the API and wallet foundation. Change username: a name field on the profile or settings screen, messages for invalid and taken names in English and Chinese, and a confirmation step. Build after the backend endpoint in `docs/tasks/backend.md` exists. Idea source: `FEATURE-CHECKLIST.md`, "Account and profile".

## Shop ideas

Owner decision in issue #105 says cosmetics only, so nothing here changes odds or payouts.

- [ ] Card styles in the shop (part F10). Preferences shipped in #103; unlocks come from the shop.
- [ ] Table themes: felt colours or backgrounds for game tables.
- [ ] Profile extras: badges, titles or avatar frames next to a name. Depends on the profile page (#95) and the display-name screen (#83).

## Venues and travel (issue #105)

The full split is in issue #105, with open decisions D1 and D4b for the owner, then frontend parts F1 to F12 and backend parts B1 to B5. Frontend parts in brief:

Owner answers: English only for now, no currency per venue, travel is free. Travel lasts until the destination loads (minimum 1 second), with a small line "Loading may take some time." that becomes a more formal line after 3 seconds.

- [ ] F1 Venue data (`venues.ts`) with English names, games and theme. Arcazo's area is dark blue (Arcazo is a Gazo subspecies on Glagglepedia). Needs D1 (names), D4b for the other venues.
- [ ] F2 Venue picker after login. Needs F1.
- [ ] F3 Game list limited to the current venue. Needs F1, F2.
- [ ] F4 Theme switching per venue (colours and font), reset on leaving. Needs F1.
- [ ] F5 Map button and travel map pop-up. Needs F1.
- [ ] F6 "Travelling..." screen (minimum 1 second, ends when the destination loads), then "Destination reached". Needs F5.
- [ ] F7 Leaving a venue during a game shows a warning (owner decision: warn, not block). Needs F5, B1.
- [ ] F8 Avatar picker: simple circle icons, some free, others locked by level (currency parked). Needs B2.
- [ ] F9 Shop screen replacing the "Shop (coming soon)" placeholder: card styles and table themes. Needs B3. No prices until currency is decided.
- [ ] F10 Locked venues, games and cosmetics show the level they need, each game has its own level (confirmed). Needs B4.
- [ ] F11 English strings and What's new entries for each shipped part.
- [ ] F12 320 px and 390 px check of each new screen.

## Real-life feature ideas (UI side)

These come from `FEATURE-CHECKLIST.md`. The UI shows state and takes player input. The API side owns money, rules, timers and stored state. These are unchecked ideas, not approved specifications.

- [ ] Game category browsing: family board games, classic board games, family card games, casino games, standard deck card games, arcade games.
- [ ] Share with friends: a share action from a game or profile.

## Handoff for Sonnet

The first change is scoped to game navigation CSS, not individual game tables. Start with the browser and keyboard check above, then choose one candidate with the owner and claim its issue before coding. Do not treat unchecked ideas as approved specifications. Check `AGENTS.md` and the in-progress issue list before touching shared files.

## Validation for issue #60

- Production build passed.
- Game filter and navigation tests passed (36 tests).
- Still needed: real-browser visual and keyboard checks on narrow screens, including Chinese labels.
- [ ] Private blackjack: add room creation and invite joining, player-ready and gameplay screens, and reconnect handling after the backend room and match APIs exist (battle-bricks-backliners #28).
- [x] Added bilingual update log entries for Landlord, Shengji, leaderboard stats and game finder improvements (#77).
- [ ] Check Shengji in the game picker in a real browser (#77).
- [ ] For local frontend tests on this machine, run npx vitest run --pool=forks --poolOptions.forks.minForks=1 --poolOptions.forks.maxForks=3 to avoid worker hangs.
- [ ] Check the new Landlord and Shengji rules tables (`.rulestable` style, PRs #81 and #92) inside the running app on a real phone. A 390px render of the Rules page in Chrome, in English and Chinese, showed no overflow; the full app, login and menu were not checked.
- [ ] Check the private blackjack stake picker, leave warning and claim countdown inside the running app with two accounts, on a phone, once the backend stakes (battle-bricks-backliners #51) are deployed. A 320px render of the lobby, a staked match with the leave warning and claim countdown, and a settled match showed no overflow; the deployed API was not tried.
- [ ] Once backend PR #58 (battle-bricks-backliners) is deployed, try the "Check the room" button and the claim countdown that starts straight away (`awaiting`/`claimableAt`) against the real API with two accounts. The join form with the new button row and the longest preview text was rendered at 320 px in both languages with no overflow (static markup and the built CSS, not the running app). Until then the claim button falls back to the board and the `TOO_EARLY` reply, and "Check the room" shows "Room unavailable" because the route does not exist yet. Then the fallback can be removed (PR #97).
- [ ] If the backend puts the idle deadline on the room response (`claimableAt`, now only in the `TOO_EARLY` error), start the claim countdown without needing one failed claim first (battle-bricks-backliners #52).
- [ ] Once the password reset routes (battle-bricks-backliners PR #71) are deployed, reset a real account's password in English and Chinese: the email arrives, a wrong and an expired code show their messages, and the new password logs in (battle-bricks-backliners #72).
- [ ] Once battle-bricks-backliners PR #74 is deployed, claim the daily bonus on the live site in English and Chinese: the balance goes up, the streak shows, and the admin log lists the claim (battle-bricks-backliners #75).

- [ ] Friends: adding someone needs their long player ID, because only that works with the friends API. Add friend by name or from the leaderboard needs a backend change first.
- [ ] Friends: there is no way to cancel a request you sent; the API does not support it yet.
