# Working in parallel

Use this when several agents (Codex, Antigravity, Claude Code or others) and people work on the repository at the same time. Every agent follows these rules mechanically.

## Principles

- One implementation task = one GitHub issue = one branch = one worktree = one PR.
- Explicit maintainer assignment—either directly or by approving a plan—allocates implementation work and authorises the agent to create a missing GitHub issue, create the isolated worktree and branch, open the draft PR, commit, push, mark the PR ready for review and see CI through to completion without re-confirming each step.
- Keep reviews and planning read-only: do not modify repository files, create task worktrees or open issues or PRs while planning. Include the planned issue, branch and PR breakdown in the plan so approval covers execution end to end. If an approved plan spans distinct tasks or file-ownership boundaries ([section 3](#3-respect-file-ownership)), split them into separate issues, worktrees and PRs.
- Resolve file-overlap, hardware-slot and dependency questions mechanically from repository state using [section 3](#3-respect-file-ownership) and [section 4](#4-avoid-and-resolve-conflicts). Escalate to the maintainer **only** when the [Decision rule](#decision-rule) says to (an uncontracted overlap in `protocol`, `interface` or `shared-data`) or at the supervised hardware gate in [section 5](#5-hardware-testing).

## 1. Claim the task

Order: confirm assignment or plan approval, run the mechanical state check, evaluate the [Decision rule](#decision-rule), create the issue if none exists yet, create your worktree ([section 2](#2-isolate-your-work)), then push an empty commit and open the draft PR. Run the check before creating an issue or writing any code.

### Mechanical state check

```shell
git fetch origin --prune
gh issue list --repo RoniSeppala/ha-topping-ble --state open --limit 100 --json number,title,labels,body
gh pr list --repo RoniSeppala/ha-topping-ble --state open --limit 100 --json number,title,isDraft,headRefName,isCrossRepository,labels,changedFiles,files,body
git ls-remote --heads origin
```

Compute the in-flight state from those outputs:

1. **Effective files of each open PR `#M`**: take the union of the comma-separated globs in its `Files:` body line and every `files[].path` returned by `gh pr list`. A freshly claimed draft PR has `changedFiles == 0`, so `Files:` carries claim-time intent while `files[].path` carries committed changes.
2. **Large PRs and PR-less remote branches**: `gh pr list --json files` returns at most 100 paths per PR. Whenever `changedFiles > 100`, or for any non-`main` branch in `git ls-remote --heads origin` without an open PR, list the full changed path set directly:
   ```shell
   git diff --name-only origin/main...origin/<branch>
   ```
   If `isCrossRepository` is `true` (a fork PR whose branch is not on `origin`), run:
   ```shell
   gh pr diff <M> --repo RoniSeppala/ha-topping-ble --name-only
   ```
3. **In-flight hardware slot**: another task holds the single hardware slot if any open PR has `Hardware: yes` in its metadata block, carries the `hardware` GitHub label, or records an active unfinished supervised hardware session.
4. Compare your planned `Files:` globs and `Hardware:` value against all open issues, open PRs and remote branches using the [Ownership map](#ownership-map), [Additive overlap check](#additive-overlap-check) and [Decision rule](#decision-rule) in section 3.

### Issue and draft PR creation

If no issue number was supplied and no open issue already covers the scope, create a focused issue and record `<N>` from the returned URL. Add `--label hardware` whenever `Hardware: yes`:

```shell
gh issue create --repo RoniSeppala/ha-topping-ble --title "<title>" --body "<problem, context and acceptance scope>"
gh issue view <N> --repo RoniSeppala/ha-topping-ble --json number,title,url
```

GitHub rejects a PR with no commits, so make an empty first commit in your task worktree, push and open the draft PR. Pass `--label hardware` if and only if `Hardware: yes`:

```shell
git commit --allow-empty -m "chore: start work on #<N>"
git push -u origin <branch>
gh pr create --repo RoniSeppala/ha-topping-ble --draft --base main --title "<title>" --body-file <pr-body-file>
```

### Required PR metadata header

Lines 1–6 of every PR description (from initial draft claim through final review and merge) must contain these exact fields in order:

```markdown
Closes #<N>
Agent/tool: <agent-or-human>
Hardware: no
Depends on: none
Files: <comma-separated repo-relative POSIX paths or fnmatch globs>
Interfaces touched: none
```

Field rules:

- `Closes #<N>`: issue number (or `Closes #none` for minor human maintenance without an issue).
- `Agent/tool:`: agent/model name (for example `Codex`, `Antigravity`, `Claude Code`) or `human`.
- `Hardware:`: `yes` or `no`. Must match the [Ownership map](#ownership-map) rule below; when `yes`, apply the `hardware` label to both the issue and the PR.
- `Depends on:`: `none`, `#<M> (wait)`, or `#<M> (contract: #<issue-or-PR>)` / `#<M> (contract: main@<sha>)` per [Dependencies and contracts](#dependencies-and-contracts). Comma-separate multiple dependencies.
- `Files:`: comma-separated repo-relative POSIX paths or `fnmatch` globs covering every file the PR plans to edit or actually edits. Never replace or delete these 6 lines during checkpoint or final PR updates.
- `Interfaces touched:`: `none`, or comma-separated `module.Symbol` names modified or added in `protocol`, `interface` or `shared-data` files.

The claim ends when the PR is merged or closed. Agree the disposition of abandoned or unfinished work with the maintainer, then close the draft PR and say why.

## 2. Isolate your work

Use one isolated worktree per task, from fresh `origin/main`. A worktree provisioned by your coding tool is suitable if it is writable, dedicated to the task and based on current `origin/main`. Otherwise create a sibling worktree so worktrees never nest inside a checkout.

```shell
git fetch origin
git worktree add ../ha-topping-ble.worktrees/<branch-with-dashes> -b <type>/issue-<N>-<description> origin/main
cd ../ha-topping-ble.worktrees/<branch-with-dashes>
uv sync --locked
```

- Branch prefixes are listed in [CONTRIBUTING.md](../../CONTRIBUTING.md#development-workflow-and-pull-requests).
- Each worktree has its own `.venv`. Sharing the uv cache is fine.
- Never edit files in, or switch branches of, another agent's worktree or the main checkout.
- Manage the complete lifecycle of your task worktree. Retain it while implementation, review, CI, handoff or follow-up verification requires it. Once the task is complete, check that there is no unpublished work or private material requiring preservation, remove your disposable environments and temporary artefacts, then remove the worktree using `git worktree remove <worktree-path>` or the coding tool's equivalent.
- After verifying that the PR was successfully merged and the local branch contains no unpublished commits, delete the branch with `git branch -d <branch>`. For a squash merge, verify the merged PR's final head SHA against the local branch tip before using `git branch -D <branch>` if Git rejects the normal deletion. Preserve unfinished or abandoned work until its disposition is agreed. Report cleanup or any blocker. Routine cleanup of completed task worktrees requires no further maintainer instruction.
- Local-only paths (`.venv`, `.venv-ha`, `.captures`, caches) are ignored by git. Do not commit them and do not copy captures between worktrees.

## 3. Respect file ownership

Edit only paths within your issue's scope. Classify every planned or modified repo-relative POSIX path by matching it against the **first matching row** (`fnmatch` semantics) in the table below.

### Ownership map

| Path glob | Area | Class | Hardware | Single-owner / scope rule |
| --- | --- | --- | --- | --- |
| `AGENTS.md`, `CLAUDE.md`, `.claude/*`, `docs/agents/*`, `.github/pull_request_template.md` | `agent-governance` | `reserved` | `no` | Maintainer-approved agent or workflow PRs only, one at a time |
| `.github/workflows/*` | `ci` | `reserved` | `no` | `ci/` PRs only, one at a time |
| `.python-version`, `pyproject.toml`, `uv.lock` | `deps-and-release` | `reserved` | `no` | Dedicated dependency PR or release preparation PR, one at a time |
| `custom_components/topping_ble/manifest.json`, `custom_components/topping_ble/brand/*`, `hacs.json`, `LICENSE` | `package-metadata` | `reserved` | `no` | Release PR (`manifest.json` version) or dedicated metadata PR |
| `custom_components/topping_ble/protocol.py` | `protocol` | `protocol` | `conditional` | Framing, `DeviceStatus`, `StatusEvent`, `PersistentDecoder`, safety validation |
| `tests/unit/fixtures/*` | `protocol-fixtures` | `protocol` | `conditional` | `Hardware: yes` for new or updated physical captures; `no` for synthetic fixtures |
| `docs/protocol.md`, `docs/control-protocol.md`, `docs/persistent-ble.md` | `protocol-docs` | `protocol` | `conditional` | `Hardware: yes` when changing hardware or recorded facts; `no` for link or prose fixes with unchanged claims |
| `custom_components/topping_ble/transport.py` | `transport` | `interface` | `conditional` | Imported by `persistent`, `coordinator`, `config_flow`, `__init__` |
| `custom_components/topping_ble/persistent.py` | `persistent` | `interface` | `conditional` | Imported by `coordinator` |
| `custom_components/topping_ble/coordinator.py` | `coordinator` | `interface` | `conditional` | Imported by `__init__`, `entity` and entity platforms |
| `custom_components/topping_ble/entity.py` | `entity-base` | `interface` | `no` | Base `ToppingEntity` imported by entity platforms |
| `tests/integration/conftest.py`, `tests/integration/__init__.py` | `integration-harness` | `interface` | `no` | Shared simulated Home Assistant and synthetic GATT fixtures |
| `custom_components/topping_ble/const.py`, `custom_components/topping_ble/__init__.py`, `custom_components/topping_ble/translations/*` | `shared-wiring` | `shared-data` | `no` | Shared option keys, `Platform` forwarding list and translation schema |
| `custom_components/topping_ble/config_flow.py` | `config-flow` | `internal` | `conditional` | Leaf config and options flow importing `const`, `protocol`, `transport` |
| `custom_components/topping_ble/binary_sensor.py`, `custom_components/topping_ble/button.py`, `custom_components/topping_ble/sensor.py`, `custom_components/topping_ble/switch.py` | `entity-platforms` | `internal` | `conditional` | Leaf Home Assistant platform modules |
| `custom_components/topping_ble/*.py` | `component-fallback` | `interface` | `conditional` | Fallback for newly added integration modules without editing this map |
| `docs/bluetooth.md`, `docs/installation.md`, `docs/releases.md`, `CONTRIBUTING.md`, `.gitignore`, `.gitattributes`, `.editorconfig` | `ops-and-policy-docs` | `internal` | `conditional` | `Hardware: yes` only when recording new physical verification results |
| `docs/roadmap.md` | `roadmap` | `append-only` | `no` | Any PR may update the items it starts, completes or discovers; exempt from the overlap checks below; on a rebase conflict keep both sides |
| `README.md`, `docs/README.md`, `docs/development.md` | `indexed-tables` | `append-only` | `no` | Additive only for designated table rows (`deletions == 0`); non-table edits are `internal` |
| `tests/unit/test_*.py`, `tests/integration/test_*.py`, `tests/distribution/test_*.py` | `test-suites` | `append-only` | `no` | Additive only when `deletions == 0` and existing helpers are untouched; `test_repository.py` governance rules require maintainer approval |

**Rule for `Hardware = conditional`**: set `Hardware: yes` (and apply `--label hardware`) if the task requires a live DX5 II session, records new hardware or capture evidence, expands outgoing setter commands or ranges, or claims physical Home Assistant verification. Otherwise set `Hardware: no` and test offline against recorded fixtures and simulated GATT/Home Assistant harnesses.

### Additive overlap check

An overlap on `<path>` between your task and open PR `#M` (remote branch `origin/<branch>`) is **additive** if and only if all four conditions hold:

1. `<path>` resolves to class `append-only` in the [Ownership map](#ownership-map) (or both tasks add brand-new files at distinct paths).
2. `#M` deletes zero lines in `<path>`:
   ```shell
   git diff --numstat origin/main...origin/<branch> -- <path>
   ```
   outputs `<added>	0	<path>` (`deletions == 0`; use `gh pr diff <M> --repo RoniSeppala/ha-topping-ble` for fork PRs).
3. Your branch deletes zero lines in `<path>`:
   ```shell
   git diff --numstat origin/main...HEAD -- <path>
   ```
   outputs `<added>	0	<path>` (at claim time before edits exist, your planned change to `<path>` is pure insertion).
4. Inspecting hunk headers and context lines with:
   ```shell
   git diff -U0 origin/main...origin/<branch> -- <path>
   git diff -U0 origin/main...HEAD -- <path>
   ```
   confirms that both diffs only insert new table rows in `README.md` (`## Current status`), `docs/README.md` (task or files tables) or `docs/development.md` (integration test-file table), or append new test functions/cases in `tests/**/test_*.py` without modifying existing helper functions or imported fixtures (note that `test_control_capture.py` imports from `test_persistent_capture.py`, and integration tests share helpers across `test_transport.py`, `test_lifecycle.py` and `test_persistent.py`).

If `deletions > 0` on either side, or prose/shared helpers change, treat `<path>` as class `internal` (non-additive).

### Decision rule

Evaluate rows **1 to 10 from top to bottom** and take the **first matching row**. Only Row 6 escalates an overlap question to the maintainer. Ignore overlaps on `docs/roadmap.md`; they never affect the decision.

| Priority | Condition observed | Required action | Contact maintainer? |
| --- | --- | --- | --- |
| 1 | Any check command (`git fetch`, `gh issue list`, `gh pr list`, `git ls-remote`) fails after one retry | Stop; do not create an issue, branch or PR and do not mark ready; report the command/auth error | No (environment block, not an overlap question) |
| 2 | An open issue, open PR or remote branch already implements the same scope | Do not open a duplicate issue or PR; stop (or resume only if explicitly assigned that branch) | No |
| 3 | Your task requires `Hardware: yes` AND any open PR has `Hardware: yes`, label `hardware` or an active supervised session | Do not open a second `Hardware: yes` PR; run only an approved `Hardware: no` offline slice if separable, otherwise wait for `#M` to merge or close | No |
| 4 | Any planned or touched path is class `reserved` and overlaps another open PR (or is outside your issue scope) | Omit the unowned path; if your issue legitimately owns that `reserved` area while `#M` holds the single-owner slot, wait for `#M` to merge or close | No |
| 5 | Overlapping paths include `protocol`, `interface` or `shared-data`, AND an explicit contract covers every shared symbol ([Dependencies and contracts](#dependencies-and-contracts)) | Proceed in **Draft** with `Depends on: #M (contract: ...)`; keep Draft until `#M` merges, then rebase onto `origin/main`, rerun checks and mark ready | No |
| 6 | Overlapping paths include `protocol`, `interface` or `shared-data` **without** an explicit contract | **Stop before claiming or pushing conflicting edits**; present `#M`, the overlapping paths and the symbols needed to the maintainer | **Yes** |
| 7 | Open legacy PR `#M` has neither a `Files:` header nor committed files (`changedFiles == 0`) | Read `#M` and its linked issue (`gh issue view`); escalate under Row 6 **only** if its scope targets `protocol`, `interface` or `shared-data` paths you also touch; otherwise proceed in Draft and re-check once `#M` pushes files | Only if Row 6 applies |
| 8 | Overlap is limited to `internal` paths, or `append-only` paths where the [Additive overlap check](#additive-overlap-check) fails (`deletions > 0`) | Sequence work: set `Depends on: #M (wait)`; wait before claiming or keep your PR in **Draft** without shared-interface edits, then rebase onto `origin/main` after `#M` merges | No |
| 9 | Overlap is limited to `append-only` paths and passes the [Additive overlap check](#additive-overlap-check) (`deletions == 0` on both sides) | Proceed normally through `gh pr ready`; if `#M` merges first, rebase onto `origin/main` and re-run checks | No |
| 10 | Zero path overlap across all open PRs and remote branches, and no hardware contention | Proceed end to end through implementation, verification, `gh pr ready` and CI | No |

## 4. Avoid and resolve conflicts

### Re-check triggers

Overlap checking is continuous, not one-shot. Re-run the [Mechanical state check](#mechanical-state-check) and [Decision rule](#decision-rule) at all four points:

1. **Before claiming** an issue or opening a draft PR ([section 1](#1-claim-the-task)).
2. **After every `git rebase origin/main`**, because newly merged commits or new open PRs may shift line numbers or ownership state.
3. **Before pushing whenever your diff outgrows `Files:`**: compare `git diff --name-only origin/main...HEAD` against the globs in your PR's `Files:` line. If any touched path is unmatched:
   - Update `Files:` and `Interfaces touched:` in the PR body first (`gh pr edit <PR> --repo RoniSeppala/ha-topping-ble --body-file <file>`, adding `--add-label hardware` if `Hardware:` changed to `yes`).
   - Re-evaluate the [Decision rule](#decision-rule) on the newly added paths **before** pushing. If a newly added path triggers Row 3, 4 or 6, revert the unowned edit or stop as that row directs.
4. **Immediately before `gh pr ready` and before the final push**, verifying that `Files:` and `Interfaces touched:` match `git diff --name-only origin/main...HEAD`.

Rebase and push hygiene:

- Before requesting review and before the final push, fetch `origin`, record the expected remote branch commit SHA, and rebase onto `origin/main`.
- Once local verification passes and the PR body follows the [pull request template](../../.github/pull_request_template.md) (keeping the 6 metadata lines at the top), push the rebased branch, mark the draft PR ready for review (`gh pr ready`), and monitor CI checks to completion.
- Resolve `uv.lock` conflicts by taking `origin/main`'s file and rerunning `uv lock`. Never merge it by hand.
- Never force-push a branch you did not create. Before rebasing, record the expected remote branch commit SHA and verify it is the revision you intend to replace. After rebasing your own branch, use `git push --force-with-lease=refs/heads/<branch>:<expected-remote-sha> origin HEAD:refs/heads/<branch>`. If the lease fails, investigate the remote changes before retrying.
- If two PRs overlap, the later one rebases onto the earlier one after it merges.

### Dependencies and contracts

Never ask the maintainer what another agent's unmerged code will look like, and never commit progress notes, task trackers, status files or temporary contract files to the repository. The only exception is the shared task-level plan in [docs/roadmap.md](../roadmap.md). When your task needs types, constants or methods from unmerged work `#M`, use one of two modes:

1. **Wait (`Depends on: #M (wait)`) — mandatory default when no written contract exists**:
   - Wait for `#M` to merge to `main` before claiming, or hold a non-overlapping **Draft** PR and rebase onto `origin/main` after `#M` merges.
2. **Build against a written contract (`Depends on: #M (contract: #<issue-or-PR>)` or `Depends on: #M (contract: main@<sha>)`)**:
   - **Merged typed interface on `main` (preferred when splitting multi-PR work)**: land a small, self-contained PR defining the shared Python `dataclass`, `Protocol`, constants or exception types on `main` (verified by strict `mypy` and unit tests). Downstream tasks then branch from `origin/main` with `Depends on: none` (or `contract: main@<sha>`).
   - **Upstream issue or PR contract block (for in-flight work)**: build against an explicit `## Interface contract` section in the upstream GitHub Issue or PR description that specifies exact module paths, typed Python signatures, raised exceptions and state invariants. Keep the downstream PR in **Draft** until `#M` merges to `main`, then rebase onto `origin/main`, remove any local stub, pass full verification and run `gh pr ready`.

## 5. Hardware testing

- Target at most **one** in-flight `Hardware: yes` (label `hardware`) PR at a time, checked mechanically via [section 1](#1-claim-the-task) and Row 3 of the [Decision rule](#decision-rule). All other concurrent tasks must be testable offline (`Hardware: no`) against recorded fixtures and simulated GATT/Home Assistant harnesses.
- All DX5 II testing is supervised, with one active test session at a time. Concurrent BLE connections remain experimentally unverified, and volume, mute and power state are shared physical state.
- When your task needs the device: finish all offline work (mocks, recorded fixtures, simulated tests) first. Then ask the maintainer "Are you ready to supervise hardware testing for `#<N>`?" and wait for an explicit yes. Another agent may already be using it.
- Follow the acceptance and stop procedures in [../installation.md](../installation.md) and the safety rules in [../control-protocol.md](../control-protocol.md).
- Do not retry in a loop if the device is busy or disconnects unexpectedly. Stop and report. If you already know another agent is using it, tell the maintainer instead of waiting silently.
- Approval applies to one supervised session. Ask again for a new session or after the maintainer ends one.
- When finished, record in your PR (below the preserved 6-line metadata header) when testing started and ended and the device state you left (power, input, output, volume, mute).

## 6. Handoff

Put unfinished work in the PR description below the preserved 6-line metadata header: current state, next step, blockers and commands run. Do not add progress notes, task lists or journals to other repository files.

In the same PR, update [docs/roadmap.md](../roadmap.md) at task level: set the status of the task you started or completed, and add any new tasks you discovered. Follow its update rules and keep per-PR detail in the PR description.
