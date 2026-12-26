# Working in parallel

Use this when several agents (Codex, Antigravity, Claude Code or others) and people work on the repository at the same time.

- One implementation task = one GitHub issue. One PR = one branch = one worktree, for one task or for [several related ones](#one-pr-or-several).
- Assignment by the maintainer, directly or by approving a plan, authorises the whole workflow through PR readiness ([AGENTS.md](../../AGENTS.md#workflow)). Include the planned issues, branches and PRs in the plan.
- Escalate to the maintainer only where the [decision rule](#decision-rule) or the hardware gate in [section 5](#5-hardware-testing) says to.

## 1. Claim the task

Order: run the state check, apply the [decision rule](#decision-rule), create the issue if none exists, create your worktree ([section 2](#2-isolate-your-work)), then push an empty commit and open the draft PR.

### One PR or several

A full CI run takes several minutes and the maintainer waits for it, so plan the PRs before you create them.

- **One PR for all your tasks that build on each other or change the same files.** Make one commit per task and close every issue: `Closes #<N>, closes #<M>`. If the plan is a sequence of steps, it is normally one PR.
- **A PR of its own** for a task that is independent, that the maintainer may want to reject or revert alone, or that needs the hardware slot while the others do not.
- **Never stack your PRs**, one on the branch of another. Every squash merge gives the next one a conflict, so it needs a rebase and a new CI run although its content did not change.
- If a task turns out to need your open PR, add it to that PR.

### Milestones

Each release has a [milestone](https://github.com/RoniSeppala/ha-topping-control/milestones) with the issues that belong to it. It is the one place that shows how far a release is, and it updates itself: a merged PR closes its issues.

| State of a task | How you see it |
| --- | --- |
| Idea, or planned for later | In the [roadmap](../roadmap.md), or an issue without a milestone |
| Planned for a release, free | Open issue in the milestone, without an open PR |
| Taken, in progress | A draft PR names the issue |
| Finished, waits for the maintainer | That PR is [ready](#ready-means-that-it-can-be-merged-now) |
| Done | The issue is closed |

- **Being in a milestone is not an assignment.** Start a task only when the maintainer has assigned it or approved your plan. If you may choose, propose a free one.
- **The maintainer decides what goes into a release.** A task that is assigned to you belongs to the next release that has no release PR yet, unless the maintainer says otherwise. Issues that you discover, and reports from users, get no milestone. Suggest one in your report.
- **Add only issues, no PRs**, because each task would count twice.
- **An issue is closed only when everything in it is done.** If your PR finishes a part, write `Part of #<N>` below the six header lines instead of closing it, and update the checklist in the issue after the merge.
- **Do not take a task out of a milestone, or create, rename or close a milestone**, except as described in the [release guide](../releases.md) or when the maintainer asks for it.

### State check

```shell
git fetch origin --prune
gh issue list --repo RoniSeppala/ha-topping-control --state open --limit 100 --json number,title,milestone,labels,body
gh pr list --repo RoniSeppala/ha-topping-control --state open --limit 100 --json number,title,isDraft,headRefName,labels,files,body
git ls-remote --heads origin
```

- A PR claims the paths in its `Files:` line and every path it already changes. A new draft has no changed files yet, so `Files:` shows its intent.
- For a remote branch without a PR, list its paths with `git diff --name-only origin/main...origin/<branch>`.
- The hardware slot is taken if an open PR says `Hardware: yes` or has the `hardware` label.

If a command still fails after one retry, stop and report the error.

### Issue and draft PR

Add `--label hardware` to both the issue and the PR if and only if the task is `Hardware: yes`. GitHub rejects a PR with no commits, so start with an empty one. `[skip ci]` keeps it from starting a CI run. Use `--milestone` only for a task that is [assigned for that release](#milestones).

```shell
gh issue create --repo RoniSeppala/ha-topping-control --milestone "<vX.Y.Z>" --title "<title>" --body "<problem, context and acceptance scope>"
git commit --allow-empty -m "chore: start work on #<N> [skip ci]"
git push -u origin <branch>
gh pr create --repo RoniSeppala/ha-topping-control --draft --base main --title "<title>" --body-file <pr-body-file>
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

- `Closes`: the issue number, `Closes #<N>, closes #<M>` for several, or `#none` for minor human maintenance and for a PR that finishes [only a part](#milestones) of an issue.
- `Hardware`: `yes` or `no`, by the rule under the [ownership map](#ownership-map).
- `Depends on`: `none`, or `#<M>` for a PR that must merge first.
- `Files`: every file the PR plans to change or changes.
- `Interfaces touched`: `none`, or the `module.Symbol` names changed in `shared` files.

The claim ends when the PR is merged or closed. Agree what happens to unfinished work with the maintainer, then close the draft and say why.

## 2. Isolate your work

Use one isolated worktree per PR, from fresh `origin/main`. A worktree provisioned by your coding tool is suitable if it is writable, dedicated to the task and based on current `origin/main`. Otherwise create a sibling worktree so worktrees never nest inside a checkout.

```shell
git fetch origin
git worktree add ../ha-topping-control.worktrees/<branch-with-dashes> -b <type>/issue-<N>-<description> origin/main
cd ../ha-topping-control.worktrees/<branch-with-dashes>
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
| `custom_components/topping_control/manifest.json`, `custom_components/topping_control/brand/*`, `hacs.json`, `LICENSE` | `reserved` | `no` | Release or metadata changes |
| `custom_components/topping_control/protocol.py`, `custom_components/topping_control/control.py`, `custom_components/topping_control/transport.py`, `custom_components/topping_control/persistent.py`, `custom_components/topping_control/coordinator.py` | `shared` | `conditional` | Protocol, control policy and connection handling |
| `tests/unit/fixtures/*`, `docs/protocol.md`, `docs/control-protocol.md`, `docs/persistent-ble.md` | `shared` | `conditional` | Protocol evidence |
| `custom_components/topping_control/entity.py`, `custom_components/topping_control/const.py`, `custom_components/topping_control/__init__.py`, `custom_components/topping_control/translations/*`, `tests/integration/conftest.py`, `tests/integration/__init__.py` | `shared` | `no` | Shared wiring and the simulated Home Assistant harness |
| `custom_components/topping_control/*.py`, `custom_components/topping_control/services.yaml`, `custom_components/topping_control/icons.json` | `open` | `conditional` | `config_flow.py`, `diagnostics.py` and the entity platforms, including `number.py` and `select.py` |
| `frontend/src/*`, `frontend/tests/*`, `frontend/e2e/*`, `custom_components/topping_control/frontend/*` | `open` | `no` | Card source and its generated bundle: one card PR at a time |
| `docs/roadmap.md` | `reserved` | `no` | Only release PRs and tasks about the roadmap itself ([why](#6-handoff)) |
| `README.md`, `CONTRIBUTING.md`, `docs/*`, `.gitignore`, `.gitattributes`, `.editorconfig` | `open` | `conditional` | |
| `tests/*` | `open` | `no` | |

Where `Hardware` is `conditional`, use `Hardware: yes` if the task needs a live DX5 II session, records new hardware or capture evidence, adds outgoing commands or widens their ranges, or claims physical Home Assistant verification. Otherwise use `Hardware: no` and test offline.

### Decision rule

Compare your planned files and hardware use with all open issues, PRs and remote branches. The first match applies.

1. **An open PR or a branch already has the same scope:** stop. Resume it only if it is assigned to you. An issue without either is free, so use it instead of creating another one.
2. **You need the hardware slot and it is taken:** do the offline part under `Hardware: no` if it can be separated. Otherwise wait.
3. **Overlap on a `reserved` path:** leave the path out, or wait until the other PR is merged or closed.
4. **Overlap on a `shared` path:** stop before pushing conflicting edits. Show the maintainer the PR, the paths and what you need from them.
5. **Any other overlap, or none:** proceed. Before your PR is ready, [test it against the others](#ready-means-that-it-can-be-merged-now).

If you need unmerged work from another contributor's PR, set `Depends on: #<M>`, keep your PR in draft and work locally. Rebase and push once, after it merges.

## 4. Push rarely, avoid and resolve conflicts

Every push to a PR starts a full CI run and cancels the one before.

- **Find problems locally.** Run the checks for your change from [development.md](../development.md) and review the diff before you push. CI confirms the result and covers the other systems.
- **Push once, when the work is finished.** Collect corrections and review comments in one push. If you must save or show unfinished work, end the message of the last commit with `[skip ci]`.
- **The last commit before the merge must not contain `[skip ci]`**, because `CI required` then never runs and the PR cannot be merged. Never put it in a PR title either: the title becomes the commit on `main`, which must be tested.
- **Do not rebase a ready PR only because `main` moved.** `main` does not require it to be up to date, and CI runs on `main` after each merge. Rebase for a conflict, or if the merged change affects the same behaviour.
- **Change only the PR description?** Edit it on GitHub. That starts no CI run.

### Ready means that it can be merged now

The maintainer must be able to merge all ready PRs one after another, in any order, without another rebase or CI run. Test your branch against every other PR that is ready, before you push and again when CI has passed:

```shell
git fetch origin pull/<M>/head
git merge-tree --write-tree --name-only HEAD FETCH_HEAD
```

Exit code 0 means no conflict. With 1, the output names the files. Two PRs that both change the card bundle always count as a conflict, because a merged bundle may not match a rebuild. If there is a conflict, use the first of these that fits:

1. Take the conflicting edit out, if your task does not need it.
2. If both PRs are yours, combine them into one and close the other.
3. The PR that was ready first is merged first, or the one with the lower number if that is unclear. **Keep yours in draft and do not report it as finished.** Say that it waits for that PR. Watch it, rebase and push once after its merge, and report yours when CI has passed.
4. If several finished PRs conflict with each other, offer the maintainer one combined PR. Combine the work of other contributors only when the maintainer agrees.

The order matters, because two agents may finish at the same time:

1. Test, push once and **stay in draft**. CI runs on drafts too.
2. When `CI required` has passed, test again, because another PR may be ready by now.
3. Without a conflict, run `gh pr ready <PR>` and tell the maintainer that it can be merged. This starts no new CI run.

If you find a conflict with a ready PR after that, the rule above decides which one goes back to draft with `gh pr ready <PR> --undo`.

### Conflicts

- Repeat the state check and decision rule after every rebase, when your diff outgrows `Files:`, and before `gh pr ready`. Update `Files:` and `Interfaces touched:` before pushing newly added paths.
- When the work is finished, rebase onto `origin/main`, rerun the checks, push, monitor CI to completion, and mark the PR ready [if nothing conflicts](#ready-means-that-it-can-be-merged-now).
- Resolve `uv.lock` conflicts by taking `origin/main`'s file and rerunning `uv lock`. Never merge it by hand.
- Never force-push a branch you did not create. Before rebasing your own, record the remote branch's commit SHA and check that it is the revision you intend to replace. Then use `git push --force-with-lease=refs/heads/<branch>:<expected-remote-sha> origin HEAD:refs/heads/<branch>`. If the lease fails, investigate before retrying.
- Do not commit progress notes, task trackers or status files. The plan is [docs/roadmap.md](../roadmap.md), and the state is in the [milestones](#milestones).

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

**Do not edit [docs/roadmap.md](../roadmap.md) in a task PR.** When every PR did, almost any two PRs that were open together changed the same file. The [milestone](#milestones) shows the state, and the release PR brings the roadmap up to date. Create an issue for each new task you discover, without a milestone, and name it in the PR description. If your work makes a plan in the roadmap wrong, say so there too. The same applies to new rows in [untested.md](../untested.md#keeping-the-list): describe in your PR what was not tested, and the release PR adds it.
