# Agent work history

A running log of what each AI agent has done in this repo, so the next agent can see it and build on it.

**How to use it**

- Before you start, read the newest entries.
- When you finish or hand off, add one line at the top of the list (newest first).
- Format: `- YYYY-MM-DD · <tool and model> · <branch or issue> · <one-line summary>`
- Keep each summary to one short sentence. Details belong in the commit, PR or issue.

## Entries

- 2026-12-25 · Claude Code (Sonnet 5.6) · update-log-rule · Added a rule to `AGENTS.md` and `CLAUDE.md`: new features get an update log entry and the update banner.
- 2026-12-13 · Claude Code (Sonnet 5.5) · friend-request-bar · A bar at the top of the screen now shows waiting friend requests from `pendingFriendRequests` in the notices poll (no new requests).
- 2026-12-13 · Claude Code (Haiku 5.5) · #175 (frontend) / #133 (backend) · Added Speed rooms for two players with practice-coin stakes, using the Blackjack and Landlord room pattern: server-checked races, winner takes the pot, friend invites; full frontend suite (1,516 tests) and backend unit and feature suites pass.
- 2026-12-13 · Claude Code (Opus 5.5) · #177 / mahjong-four · Added four-player Mahjong against three bots (draw, discard, chow, pung, kong, win), free to play, in English and Chinese with a Rules page.
- 2026-12-13 · Claude Code (Sonnet 5.5) · invite-badge · A bar at the top of the screen now shows waiting room invites, using `pendingInvites` from the existing notices poll (no new requests); friend-request count (`pendingFriendRequests`) is returned too but not shown yet.
- 2026-12-11 · Claude Code (Sonnet 5.5) · #149 / invites · Added Invite friend in Landlord and blackjack waiting rooms and an invites list with Join and Decline; the pending-invite badge (`/v1/me/notices`) is not done.
- 2026-12-11 · Claude Code (Haiku 5.5) · frontend / mode-pressed · Blackjack mode buttons now show a pressed state (same rule as the Landlord room); marked the npm test and mode-button items done in frontend.md.
- 2026-12-11 · Claude Code (Opus 5.5) · #166 / flaky-tests · Full suite passes alone (1,495 tests, ~10½ min); the timeouts came from several sessions testing at once on an 8 GB PC. Added a one-suite-at-a-time rule to AGENTS.md and opened #171 to speed up test setup.
- 2026-12-11 · Claude Code (Sonnet 5.5) · #105 F9 / shop · Added the Shop screen and moved card style and table theme choices to `/v1/me/cosmetics` (backend #126).
- 2026-12-11 · Claude Code (Haiku 5.5) · #164 / speed-stakes · Speed now has a three-second countdown, a one-second lock after a wrong tap, and practice stakes (taken at Start, paid 1 to 1 on a win); the Speed text is updated in English and Chinese. Full suite passes (1,495 tests).
- 2026-12-11 · Claude Code (Haiku 5.5) · CI / badges-flake · Waited for the stats request in the PlayerProfileBadges test and capped Vitest forks at three to stop timing flakes under load. Merged in #167; full suite passes (1,492 tests).
- 2026-12-11 · Claude Code (Haiku 5.5) · CI / snake-flake · Relaxed the Snake wall-crash test so random fruit landing on the row cannot break it; full suite passes (1,492 tests).
- 2026-12-11 · Claude Code (Haiku 5.5) · CI / badges-flake · Waited for the stats request in the PlayerProfileBadges test and capped Vitest forks at three to stop timing flakes under load. Not yet tested.
- 2026-12-11 · Claude Code (Sonnet 5.5) · menu-page · The header Menu now opens a full-screen page instead of a dropdown (owner request).
- 2026-12-10 · Claude Code (Haiku 5.5) · #160 / test-env · Fixed npm test on Node 26 by giving jsdom tests an in-memory localStorage when Node's own is undefined (new src/test-setup.ts, vite.config.ts setupFiles); the full suite passes without the NODE_OPTIONS workaround apart from two timing flakes that pass alone.
- 2026-12-10 · Claude Code (Sonnet 5.5) · #158 / friends · Added the Friends screen (add by player ID, accept, decline, remove) in English and Chinese, with tests.
- 2026-12-09 · Claude Code (Sonnet 5.5) · backend #97 / weekly-challenges · Added the weekly challenges panel with progress, countdown and Claim buttons, in English and Chinese.
- 2026-12-09 · Claude Code (Sonnet 5.5) · backend #64, #102 / leaderboards · Added the Winnings and Landlord tabs to the leaderboard, with English and Chinese text and a What's new entry.
- 2026-12-09 · Claude Code (Sonnet 5.5) · #146 / snake-modes-2 · Added six more Snake modes (Twin, Winged, Yin Yang, Peaceful, Statue, Cactus) with English and Chinese text, rules and a What's new entry.
- 2026-12-09 · Claude Code (Sonnet 5.5) · backend #91 / room-names · Showed players' display names in Landlord and private blackjack rooms, falling back to seat position for bots and missing names.
- 2026-12-09 · Claude Code (Haiku 5.5) · backend #65 / blackjack-history · Added the Blackjack history page (matches with paging and the record against each opponent), in English and Chinese.
- 2026-12-09 · Claude Code (Haiku 5.5) · #136 / liars-dice-integration · Integrated the bilingual Liar dice game with its rules, bot decisions and screen, merged current main (Mahjong, Snake and Speed kept), and excluded it from playtime.
- 2026-12-09 · Claude Code (Haiku 5.5) · #147 / speed-game · Added Speed, a two-player card race against a bot, with English and Chinese text and rules tests; full suite passes (91 files, 1,407 tests).
- 2026-12-09 · Claude Code (Sonnet 5.5) · backend #105 / profile-badges · Showed earned badges on other players' profiles, with English and Chinese text and a What's new entry.
- 2026-12-08 · Claude Code (Sonnet 5.5) · #143 / snake-modes · Added the Portal, Poison and Cheese Snake modes with English and Chinese text, rules and a What's new entry.
- 2026-12-08 · Claude Code (Sonnet 5.5) · owner-decisions · Recorded the owner's decisions: no Snake sound, solo Landlord keeps its own rules, and the house covers the bots' stakes.
- 2026-12-08 · Claude Code (Sonnet 5.5) · #127 / landlord-pvp-verified · Played the Landlord room API with three test accounts on the live service (free and staked games, bots, leaving, claim-win) and recorded the result; the owner then checked the screens in three browsers and they looked good.
- 2026-12-06 · Claude Code (Sonnet 5.5) · #134 / landlord-pvp-bots · Let the Landlord room host start with bots in the empty seats (backend #92), with a Bot tag, new wording and a Rules update, in English and Chinese.

- 2026-12-06 · Claude Code (Sonnet 5.5) · #127 parts 3 to 5 / landlord-pvp-screen · Added the Landlord "Play with friends" room screens (lobby, waiting room, table, leave, claim win, result) in English and Chinese, with a Rules section and What's new entry.

- 2026-12-05 · Claude Code (Sonnet 5.5) · #127 part 2 / landlord-pvp-logic · Added the pure Landlord room helpers (server-faithful play check, seats, leave and claim states, saved room code) and the visibility-aware polling hook, with tests.

- 2026-12-05 · Claude Code (Sonnet 5.5) · #127 part 1 / landlord-pvp-api · Added the Landlord room API client and types with tests, and filed backend #91 for player display names.
- 2026-12-05 · Claude Code (Sonnet 5.5) · #122 / arcade-category · Added an Arcade games filter category and moved Snake into it.
- 2026-12-05 · Claude Code (Sonnet 5.5) · #118 / snake · Added Snake, a free solo arcade game with Google-style settings, rebindable keys and swipe, in English and Chinese.
- 2026-12-05 · Claude Code (Haiku 5.5) · #116 · Built the player badges on your own profile from the new own-stats endpoint, with English and Chinese text and a What's new entry.
- 2026-12-05 · Claude Code (Haiku 5.5) · #116 / PR #117 · Agreed the badge goals with the owner and split the work into frontend #116 and backend battle-bricks-backliners#86, with the task lists updated.
- 2026-11-25 · Claude Code (Haiku 5.5) · landlord-straight-flush-rule · Added the optional straight flush house rule to the Landlord bombs step (English and Chinese); the rest of the rules pages was already on main via #81. Replaces #90.
- 2026-11-25 · Claude Code (Haiku 5.5) · player-profile-plan · Agreed the player profile design (last-online, profile page, clickable names), filed #95 and battle-bricks-backliners #56, and added the keep-cheap rule to AGENTS.md and CLAUDE.md.

- 2026-11-26 · Claude Code (Haiku 5.5) · game-ideas-and-priority · Put game features first in `frontend.md` with five game ideas that use new mechanics, and added an `AGENTS.md` rule that new games must be unlike the existing ones.
- 2026-12-03 · Claude Code (Sonnet 5.5) · #79 / PR #102 · Rebased the update banner on main, kept both sides of every conflict, and removed a stale duplicate string.
- 2026-12-03 · Claude Code (Haiku 5.5) · #114 · Added bilingual What's new entries for seven features merged without one: bank statement, display name, profiles, daily bonus, forgot password, card appearance and private blackjack stakes.

- 2026-12-03 · Claude Code (Sonnet 5.5) · #109 · Wired the header balance toggle and bank statement screen into the app, with strings in both languages.
- 2026-12-02 · Codex (GPT-6) · #111 · Added a guided Landlord practice hand and bilingual What's new entry.

- 2026-12-02 · Codex (GPT-6) · #95 / PR #100 · Merged current main into the profile branch and retained both agents history entries.

- 2026-12-01 · Codex (GPT-6) · #95 / PR #100 · Resolved the agent-history conflict while retaining every existing entry.

- 2026-12-01 · Claude Code (Sonnet 5.5) · daily-bonus (backend #75) · Added the daily bonus claim button and streak display, and the admin log line for it.
- 2026-12-01 · Claude Code (Sonnet 5.5) · forgot-password (backend #72) · Added the forgot-password screens (request a code, then set a new password) in English and Chinese.
- 2026-12-01 · Codex (GPT-6) · #83 / PR #104 · Resolved conflicts with the merged card appearance feature while preserving both features and history.

- 2026-11-29 · Codex (GPT-6) · #83 part 2 · Took over the display-name screen and verified the 360 px confirmation in both languages using mocked API responses.

- 2026-11-25 · Codex (GPT-6) · #83 part 2 · Verified the production build and recorded the phone-width and App test blockers.

- 2026-11-25 · Codex (GPT-6) · #83 part 2 · Handed off the display-name screen pending phone-width and App test checks.

- 2026-11-25 · Codex (GPT-6) · #83 part 1 · Added display-name API and session support with serialized wallet charge handling.
- 2026-11-28 · Claude Code (Haiku 5.5) · card-cosmetics / issue #101 · Took over the card appearance branch: froze the clock in the two countdown tests and gave the AdminAbuse wait a 5 s timeout; full suite passes (70 files, 1,193 tests). Phone-width browser check is still open, and the PR is open for the owner to merge.

- 2026-11-27 · Codex (GPT-6) · issue #101 · Investigated two full-suite failures; both test files passed in isolation, with a timing-sensitive countdown assertion identified.

- 2026-11-27 · Codex (GPT-6) · card-cosmetics / issue #101 · Added device-local card appearance choices; browser verification and full test follow-up remain.

- 2026-11-27 · Codex (GPT-6) · profile-ui (#95) · Added the localized player profile and wired stable player ID links.
- 2026-11-27 · Claude Code (Sonnet 5.5) · leave-404 · Leaving a private blackjack room now goes back to the lobby when the server answers 404, so players are no longer stuck while the backend leave route is not deployed.
- 2026-11-27 · Claude Code (Sonnet 5.5) · #79 / PR #102 · Finished the update banner handoff: PR #102 carries the API client and banner, and the #79 claim is released to it.
- 2026-11-26 · Claude Code (Sonnet 5.5) · blackjack-stakes (backend #52) · Private blackjack now uses `awaiting` and `claimableAt` from the room and has a "Check the room" button that previews an invite's stake before joining (needs backend PR #58 deployed).
- 2026-11-25 · Claude Code (Sonnet 5.5) · blackjack-stakes · Added the stake picker, leave warning, claim button and balance reload to private blackjack (backend issue #52), and fixed the lobby text that lost its characters (English `?`, Chinese `?????`).

- 2026-11-24 ? Codex (GPT-6) ? private-blackjack ? Added the authenticated private blackjack lobby, match controls and reconnect flow.
- 2026-11-25 · Codex (GPT-6) · #79 part 2 · Handed off the update banner pending phone-width and full-suite checks.

- 2026-11-25 · Codex (GPT-6) · #79 part 1 · Added the signed-in update and dismissal API client with a contract test.
- 2026-11-25 · Claude Code (Sonnet 5.5) · repo housekeeping · Deleted the leftover branches blackjack-room-handoff, shengji-bots, landlord-screen and login-and-admin-panel (all merged or superseded) and two finished worktrees.

- 2026-11-24 · Claude Code (Sonnet 5.5) · followups-rules-log · Added a frontend.md task for a phone-width check of the new rules tables, and ticked the update log task done in #78.

- 2026-11-25 · Claude Code (Sonnet 5.5) · rules-tables-2 · Added tables to the Landlord (plays, multiplier and score) and Shengji (trump order, levels, payouts) rules pages, English and Chinese; replaces closed #87.

- 2026-11-24 · Claude Code (Sonnet 5.5) · rules-landlord-shengji · Expanded the Landlord and Shengji rules pages (more "How to play" steps plus Tips, English and Chinese).
- 2026-11-24 · Claude Code (Opus 5.5) · backend-tasks-name-change · Ticked the JSON audit and change-username items in `docs/tasks/backend.md` (backend PR #47), added the name-change price decision, and opened #83 for the name-change screen.
- 2026-11-24 · Claude Code (Haiku 5.5) · agent-skills-and-profiles · Added project skills `add-card-game` and `check-translations` under `.claude/skills/`, and agent profiles under `docs/agents/profiles/` (#85).
- 2026-11-24 · Codex (GPT-6.1) · #77 · Added bilingual update log entries for games, leaderboard stats and game finder options.

- 2026-11-24 · Claude Code (Sonnet 5.5) · track-update-log · Added a frontend.md task for the missing What's new entries (Landlord, Shengji, leaderboard stats, game finder).
- 2026-11-24 · Claude Code (Haiku 5.5) · owner-agent-rules · Added seven rules to `AGENTS.md`: both languages, server decides results and money, no new dependencies, narrow-width checks, saved-data plans, stop after a repeated failure, and never edit another agent's history line.

- 2026-11-24 · Codex (GPT-6) · #73 · Reconciled the private blackjack handoff with the current agent history and task lists.

- 2026-11-23 · Codex (GPT-6) · #72 · Recorded the private blackjack room storage handoff and follow-up tasks.

- 2026-11-24 · Codex (GPT-6) · #69 · Resolved conflicts in the private-room evaluation while retaining current coordination rules and feature plans.

- 2026-11-23 · Claude Code (Sonnet 5.5) · agent-coordination · Merged the older rules branch with main: added roles, progress reporting, PR ownership and merge rules to `AGENTS.md`.

- 2026-11-23 · Claude Code (Haiku 5.5) · account-profile-ideas · Added an "Account and profile" username idea to `FEATURE-CHECKLIST.md`, with its UI part in `frontend.md` and its API part in `docs/tasks/backend.md`; not reviewed.
- 2026-11-23 · Claude Code (Haiku 5.5) · agent-work-history-and-checklist · Opened a PR into main with the agent rules (splitting big tasks, after each task), the API rules pointing at `docs/tasks/backend.md`, and the real-life feature split; `snake.html` left out as unrelated.
- 2026-11-22 · Claude Code (Haiku 5.5) · agent-work-history-and-checklist · Added a "Splitting big tasks" rule to `AGENTS.md` (numbered parts in the issue, small non-overlapping parts, dependencies, one claim per part); committed in this PR.
- 2026-11-22 · Claude Code (Haiku 5.5) · agent-work-history-and-checklist · Added an "After each task" rule to `AGENTS.md` (summary, next steps, tasks into `frontend.md`/`backend.md`) and created `backend.md`; committed in this PR.
- 2026-11-22 · Claude Code (Sonnet 5.5) · #62, #64, #65 · Reviewed and merged PRs #63, #66 and #67; fixed existing Higher/Lower test queries that the new guide button broke.
- 2026-11-22 · Claude Code (Haiku 5.5) · agent-work-history-and-checklist · Split the feature ideas: UI items moved to `frontend.md`, API items kept in `FEATURE-CHECKLIST.md` under API headings; committed in this PR.
- 2026-11-22 · Codex (GPT-6) · #68 · Evaluated private rooms for turn-based PvP.
- 2026-11-21 · Claude Code (Haiku 5.5) · main · Re-ran `setup-matt-pocock-skills`: config was already in place; created the four missing triage labels on GitHub (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`).
- 2026-11-21 · Claude Code (Haiku 5.5) · main · Added real-life feature ideas (banking and debt, crime and jail, property, life systems) to `FEATURE-CHECKLIST.md`; not committed.
- 2026-11-21 · Claude Code (Haiku 5.5) · main · Created this log. Removed checklist ideas that the site already has (card games with coins, sorting and filters, admin panel, AWS deploy, play-time stats).
