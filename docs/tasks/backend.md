# Backend future tasks

Ideas for backend work found while working on other tasks. Backend agents (Opus, Sol) add and tick items here. See `AGENTS.md`.

Format: `- [ ] <task>, found while working on #<issue>`

- [x] Report interrupted API response bodies as network errors, claimed in #64.
- [x] Audit successful API responses that require JSON so empty or malformed bodies produce an explicit error, found while working on #64. Done 2026-11-24: every backend route whose body the site reads returns JSON; only `POST /v1/users/resend-code` returns an empty 202, and the site reads no body from it.
- [x] API: change username. An endpoint to change a display name, with a uniqueness check, length and character rules, and a limit on how often it can change (cost or cooldown still to decide). Owner idea, no issue yet; see `FEATURE-CHECKLIST.md`, "Account and profile". Built in battle-bricks-backliners #46 (PR #47, in review); the frontend half is #83.
- [ ] Decide the final price of a name change: 1000 practice coins is a placeholder (`NAME_CHANGE_COST` in the backend's `src/names.ts`). Owner decision, found while working on battle-bricks-backliners #46.
- [ ] API: last-seen tracking (at most one write per player every 5 minutes) and a signed-in public profile route for active players, found while grilling the player profile design. Backend issue battle-bricks-backliners #56; frontend half is favourite-action-adventure #95.
- [ ] Landlord room view: include the players' display names (`playerNames`, same order as `players`) so the table can name the two opponents without extra requests (battle-bricks-backliners #91, frontend favourite-action-adventure #127).
- [ ] Landlord PvP: server bots for empty seats (battle-bricks-backliners #84) and match history (#85). Until the bots exist a room needs three real players; the lobby says so (frontend favourite-action-adventure #127).
- [ ] Private blackjack: expose authenticated room routes after backend PR #26, add rate limits and DynamoDB integration tests, and connect authoritative match state (battle-bricks-backliners #28, #31).

Venues, avatars, shop and levels. Found while working on #105 (frontend side). Open a backend issue in `battle-bricks-backliners` for these parts, and add its number here. Owner decisions D1 and D4b in #105 come first.

- [ ] B1 Current venue: store each player's venue. Travel is free and the client waits for the destination to load, so no server-timed arrival is needed. Travel during an active game follows the warn rule in #105, F7 (owner decision: warn, not block). Found while working on #105.
- [ ] Player badges: read endpoint for the signed-in player's own stats and daily bonus streak, so the frontend can work out badges (battle-bricks-backliners#86, frontend #116).
- [ ] B2 Avatars: catalogue of simple circle icons, some free and others locked by level (currency parked), the player's owned icons, and set-avatar on the profile. Found while working on #105.
- [ ] B3 Shop: catalogue of card styles and table themes, purchases and server-side ownership. Purchases must be idempotent. Currency is parked (#105), so prices wait. Found while working on #105.
- [ ] B4 XP and levels: XP per game played, a win gives 2.5 times the XP of a loss, exponential level thresholds (per game, confirmed), stored on the server, with unlocked venues, games and cosmetics in the API response. Per-game levels are confirmed; placeholder XP numbers are fine. Found while working on #105.
- [ ] B5 Stored data plan: new fields on the player record, with a migration note in the PR (`AGENTS.md`, "Saved data needs a plan"). Found while working on #105.
