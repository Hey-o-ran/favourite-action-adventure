## Agent skills

### Issue tracker

GitHub Issues in `Hey-o-ran/favourite-action-adventure`, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## New features

Every new player-facing feature gets an update log entry and the update banner. The full rule is under "Announcing new features" in `AGENTS.md`.

## Work history

Read the newest entries in `docs/agents/history.md` before you start. When you finish or hand off, add one line at the top of it, as described in `AGENTS.md`.

## Project cost

Keep the project as cheap as possible: the fewest database reads and writes, and no new tables, indexes, services or packages unless the change explains why. The full rule is in `AGENTS.md`.
