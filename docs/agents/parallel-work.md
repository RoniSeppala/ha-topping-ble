# Working in parallel

Use this when several agents (Codex, Antigravity, Claude Code or others) and people work on the repository at the same time.

- One implementation task = one GitHub issue = one branch = one worktree = one PR.
- Assignment by the maintainer, directly or by approving a plan, authorises the whole workflow through PR readiness ([AGENTS.md](../../AGENTS.md#workflow)). Include the planned issues, branches and PRs in the plan.
- Escalate to the maintainer only where the [decision rule](#decision-rule) or the hardware gate in [section 5](#5-hardware-testing) says to.

## 1. Claim the task

Order: run the state check, apply the [decision rule](#decision-rule), create the issue if none exists, create your worktree ([section 2](#2-isolate-your-work)), then push an empty commit and open the draft PR.

### State check

```shell
git fetch origin --prune
gh issue list --repo RoniSeppala/ha-topping-ble --state open --limit 100 --json number,title,labels,body
gh pr list --repo RoniSeppala/ha-topping-ble --state open --limit 100 --json number,title,isDraft,headRefName,labels,files,body
git ls-remote --heads origin
```

- A PR claims the paths in its `Files:` line and every path it already changes. A new draft has no changed files yet, so `Files:` shows its intent.
- For a remote branch without a PR, list its paths with `git diff --name-only origin/main...origin/<branch>`.
- The hardware slot is taken if an open PR says `Hardware: yes` or has the `hardware` label.

If a command still fails after one retry, stop and report the error.

### Issue and draft PR

Add `--label hardware` to both the issue and the PR if and only if the task is `Hardware: yes`. GitHub rejects a PR with no commits, so start with an empty one.

```shell
gh issue create --repo RoniSeppala/ha-topping-ble --title "<title>" --body "<problem, context and acceptance scope>"
git commit --allow-empty -m "chore: start work on #<N>"
git push -u origin <branch>
gh pr create --repo RoniSeppala/ha-topping-ble --draft --base main --title "<title>" --body-file <pr-body-file>
```

The PR description starts with these six lines, in this order, from the first draft until merge:

```markdown
Closes #<N>
Agent/tool: <agent-or-human>
Hardware: no
Depends on: none
Files: <comma-separated repo-relative paths or globs>
Interfaces touched: none
```

- `Closes`: the issue number, or `#none` for minor human maintenance.
- `Hardware`: `yes` or `no`, by the rule under the [ownership map](#ownership-map).
- `Depends on`: `none`, or `#<M>` for a PR that must merge first.
- `Files`: every file the PR plans to change or changes.
- `Interfaces touched`: `none`, or the `module.Symbol` names changed in `shared` files.

The claim ends when the PR is merged or closed. Agree what happens to unfinished work with the maintainer, then close the draft and say why.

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
- Local-only paths (`.venv`, `.venv-ha`, `.captures`, caches) are ignored by git. Do not commit them and do not copy captures between worktrees.

### Clean up

Clean up your own task without asking, then report it. Do not ask for permission first or leave it to the maintainer.

1. **When CI has passed:** remove the temporary files, containers and other disposable environments you created. Keep the worktree and branch for review and follow-up. Say that they will be removed after the merge.
2. **When the PR is merged:** remove the worktree and the local branch. Check the PR state yourself with `gh pr view <PR> --json state,headRefOid` whenever the session continues after CI. A task without a PR is done when its result is delivered.
    - First check that the worktree has no uncommitted or unpublished work and no private material that must be kept, such as captures.
    - Run `git worktree remove <worktree-path>` from outside the worktree, or use the coding tool's equivalent.
    - Delete the branch with `git branch -d <branch>`. Git may reject this after a squash merge. Use `git branch -D <branch>` only if the PR is merged and its `headRefOid` equals the local branch tip.
3. **Afterwards:** report what you removed, what you kept and why.

If a check fails, keep the affected item and report the blocker. Never force the removal of a worktree. Keep unfinished or abandoned work until the maintainer has decided what happens to it. Never clean up another contributor's worktree or branch.

## 3. Respect file ownership

Edit only paths within your issue's scope. The first matching row (`fnmatch`) decides the class.

### Ownership map

| Path glob | Class | Hardware | Rule |
| --- | --- | --- | --- |
| `AGENTS.md`, `CLAUDE.md`, `.claude/*`, `docs/agents/*`, `.github/pull_request_template.md`, `.github/ISSUE_TEMPLATE/*`, `tests/unit/test_repository.py` | `reserved` | `no` | Governance: needs maintainer approval |
| `.github/workflows/*` | `reserved` | `no` | CI changes |
| `.python-version`, `pyproject.toml`, `uv.lock` | `reserved` | `no` | Dependency, tooling or release changes |
| `frontend/package.json`, `frontend/package-lock.json`, `frontend/tsconfig.json`, `frontend/.node-version` | `reserved` | `no` | Card dependency and tooling changes |
| `custom_components/topping_ble/manifest.json`, `custom_components/topping_ble/brand/*`, `hacs.json`, `LICENSE` | `reserved` | `no` | Release or metadata changes |
| `custom_components/topping_ble/protocol.py`, `custom_components/topping_ble/control.py`, `custom_components/topping_ble/transport.py`, `custom_components/topping_ble/persistent.py`, `custom_components/topping_ble/coordinator.py` | `shared` | `conditional` | Protocol, control policy and connection handling |
| `tests/unit/fixtures/*`, `docs/protocol.md`, `docs/control-protocol.md`, `docs/persistent-ble.md` | `shared` | `conditional` | Protocol evidence |
| `custom_components/topping_ble/entity.py`, `custom_components/topping_ble/const.py`, `custom_components/topping_ble/__init__.py`, `custom_components/topping_ble/translations/*`, `tests/integration/conftest.py`, `tests/integration/__init__.py` | `shared` | `no` | Shared wiring and the simulated Home Assistant harness |
| `custom_components/topping_ble/*.py`, `custom_components/topping_ble/services.yaml`, `custom_components/topping_ble/icons.json` | `open` | `conditional` | `config_flow.py`, `diagnostics.py` and the entity platforms, including `number.py` and `select.py` |
| `frontend/src/*`, `frontend/tests/*`, `frontend/e2e/*`, `custom_components/topping_ble/frontend/*` | `open` | `no` | Card source and its generated bundle: one card PR at a time |
| `docs/roadmap.md` | `open` | `no` | Any PR may edit it. Ignore overlaps, and keep both sides in a conflict |
| `README.md`, `CONTRIBUTING.md`, `docs/*`, `.gitignore`, `.gitattributes`, `.editorconfig` | `open` | `conditional` | |
| `tests/*` | `open` | `no` | |

Where `Hardware` is `conditional`, use `Hardware: yes` if the task needs a live DX5 II session, records new hardware or capture evidence, adds outgoing commands or widens their ranges, or claims physical Home Assistant verification. Otherwise use `Hardware: no` and test offline.

### Decision rule

Compare your planned files and hardware use with all open issues, PRs and remote branches. The first match applies.

1. **The same scope is already open:** stop. Resume it only if it is assigned to you.
2. **You need the hardware slot and it is taken:** do the offline part under `Hardware: no` if it can be separated. Otherwise wait.
3. **Overlap on a `reserved` path:** leave the path out, or wait until the other PR is merged or closed.
4. **Overlap on a `shared` path:** stop before pushing conflicting edits. Show the maintainer the PR, the paths and what you need from them.
5. **Any other overlap, or none:** proceed. Whichever PR merges second rebases.

If you need unmerged work from another PR, set `Depends on: #<M>`, keep your PR in draft and rebase after it merges.

## 4. Avoid and resolve conflicts

- Repeat the state check and decision rule after every rebase, when your diff outgrows `Files:`, and before `gh pr ready`. Update `Files:` and `Interfaces touched:` before pushing newly added paths.
- Before requesting review, rebase onto `origin/main`, rerun the checks, push, mark the PR ready and monitor CI to completion.
- Resolve `uv.lock` conflicts by taking `origin/main`'s file and rerunning `uv lock`. Never merge it by hand.
- Never force-push a branch you did not create. Before rebasing your own, record the remote branch's commit SHA and check that it is the revision you intend to replace. Then use `git push --force-with-lease=refs/heads/<branch>:<expected-remote-sha> origin HEAD:refs/heads/<branch>`. If the lease fails, investigate before retrying.
- Do not commit progress notes, task trackers or status files. The only shared plan is [docs/roadmap.md](../roadmap.md).

## 5. Hardware testing

- Target at most **one** in-flight `Hardware: yes` (label `hardware`) PR at a time, checked with the [state check](#state-check). All other concurrent tasks must be testable offline (`Hardware: no`) against recorded fixtures and simulated GATT/Home Assistant harnesses.
- All DX5 II testing is supervised, with one active test session at a time. Concurrent BLE connections remain experimentally unverified, and volume, mute and power state are shared physical state.
- When your task needs the device: finish all offline work (mocks, recorded fixtures, simulated tests) first. Then ask the maintainer "Are you ready to supervise hardware testing for `#<N>`?" and wait for an explicit yes. Another agent may already be using it.
- Follow the acceptance and stop procedures in [../hardware-testing.md](../hardware-testing.md) and the safety rules in [../control-protocol.md](../control-protocol.md).
- Do not retry in a loop if the device is busy or disconnects unexpectedly. Stop and report. If you already know another agent is using it, tell the maintainer instead of waiting silently.
- Approval applies to one supervised session. Ask again for a new session or after the maintainer ends one.
- When finished, record in your PR (below the preserved 6-line metadata header) when testing started and ended and the device state you left (power, input, output, volume, mute).

## 6. Handoff

Put unfinished work in the PR description below the preserved 6-line metadata header: current state, next step, blockers and commands run. Do not add progress notes, task lists or journals to other repository files.

In the same PR, update [docs/roadmap.md](../roadmap.md) at task level: set the status of the task you started or completed, and add any new tasks you discovered. Follow its update rules and keep per-PR detail in the PR description.
