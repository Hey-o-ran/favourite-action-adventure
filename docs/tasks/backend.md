# Backend future tasks

Ideas for backend work found while working on other tasks. Backend agents (Opus, Sol) add and tick items here. See `AGENTS.md`.

Format: `- [ ] <task>, found while working on #<issue>`

- [x] Report interrupted API response bodies as network errors, claimed in #64.
- [x] Audit successful API responses that require JSON so empty or malformed bodies produce an explicit error, found while working on #64. Done 2026-11-24: every backend route whose body the site reads returns JSON; only `POST /v1/users/resend-code` returns an empty 202, and the site reads no body from it.
- [x] API: change username. An endpoint to change a display name, with a uniqueness check, length and character rules, and a limit on how often it can change (cost or cooldown still to decide). Owner idea, no issue yet; see `FEATURE-CHECKLIST.md`, "Account and profile". Built in battle-bricks-backliners #46 (PR #47, in review); the frontend half is #83.
- [x] Decide the final price of a name change: 1000 practice coins, kept by the owner on 2026-12-11 (`NAME_CHANGE_COST` in the backend's `src/names.ts`). Found while working on battle-bricks-backliners #46.
- [x] API: last-seen tracking (at most one write per player every 5 minutes) and a signed-in public profile route for active players, found while grilling the player profile design. Backend issue battle-bricks-backliners #56; frontend half is favourite-action-adventure #95. Done in battle-bricks-backliners PR #61.
- [x] Landlord and blackjack room views include the players' display names (`playerNames`, same order as `players`; battle-bricks-backliners #91 / PR #98). The frontend shows them.
- [x] Landlord PvP: match history (battle-bricks-backliners #85, PR #94). Server bots for empty seats (#84) are done; the owner confirmed on 2026-12-08 that the house covers the bots' stakes.
- [x] Private blackjack: expose authenticated room routes after backend PR #26, add rate limits and DynamoDB integration tests, and connect authoritative match state (battle-bricks-backliners #28, #31 / PR #32). Room routes are live with per-route throttling in `lib/api-stack.ts`, and DynamoDB integration tests are in `test/blackjackRooms.integration.test.ts` and `test/blackjackStakes.integration.test.ts`.

Venues, avatars, shop and levels. Found while working on #105 (frontend side). Each part has a backend issue in `battle-bricks-backliners`. All are done as of 2026-12-11. Currency is still parked, so items unlock by level only.

- [x] B1 Current venue: store each player's venue. Travel is free and the client waits for the destination to load, so no server-timed arrival is needed. Travel during an active game follows the warn rule in #105, F7 (owner decision: warn, not block). Found while working on #105. Done: battle-bricks-backliners #117 / PR #120, `GET/PUT /v1/me/venue`. Any well-formed venue id is accepted until D1 names the venues.
- [x] Player badges: read endpoint for the signed-in player's own stats and daily bonus streak, so the frontend can work out badges (battle-bricks-backliners#86, frontend #116).
- [x] B2 Avatars: catalogue of simple circle icons, some free and others locked by level (currency parked), the player's owned icons, and set-avatar on the profile. Found while working on #105. Done: battle-bricks-backliners #123 / PR #124, `GET /v1/me/avatars` and `PUT /v1/me/avatar`, unlocked by overall level; the avatar shows on public profiles.
- [x] B3 Shop: catalogue of card styles and table themes, purchases and server-side ownership. Purchases must be idempotent. Currency is parked (#105), so prices wait. Found while working on #105. Done without currency (owner: unlock by level, like avatars): battle-bricks-backliners #125 / PR #126, `GET/PUT /v1/me/cosmetics`. Purchases wait for currency.
- [x] B4 XP and levels: XP per game played, a win gives 2.5 times the XP of a loss, exponential level thresholds (per game, confirmed), stored on the server, with unlocked venues, games and cosmetics in the API response. Per-game levels are confirmed; placeholder XP numbers are fine. Found while working on #105. Done: battle-bricks-backliners #116 / PR #118 (per game) and #121 / PR #122 (overall level), `GET /v1/me/levels`. XP is worked out from the stored stats, so nothing new is stored.
- [x] B5 Stored data plan: new fields on the player record, with a migration note in the PR (`AGENTS.md`, "Saved data needs a plan"). Found while working on #105. Done in each PR above: new profile fields `venue`, `venueAt`, `avatar` and `cosmetics`. Players without them get defaults, so nothing needs migrating.

Friend requests (owner: all three ways).

- [x] Send friend requests by display name, show `friendState` on public profiles, and count incoming requests in the notices poll: battle-bricks-backliners #127 / PR #129. The frontend half is battle-bricks-backliners #128.
