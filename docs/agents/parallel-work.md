# Working in parallel

Use this when: several agents (Codex, Antigravity or others) and people work on the repository at the same time. Every agent follows it.

## Principles

- One implementation task = one GitHub issue = one branch = one worktree = one PR.
- Explicit maintainer assignment—either directly or by approving a plan—allocates implementation work and authorises the agent to create a missing GitHub issue, create the isolated worktree and branch, open the draft PR, commit, push, mark the PR ready for review and see CI through to completion without re-confirming each step.
- Keep reviews and planning read-only: do not modify repository files, create task worktrees or open issues or PRs while planning. Include the planned issue, branch and PR breakdown in the plan so approval covers execution end to end. If an approved plan spans distinct tasks or file-ownership boundaries (section 3), split them into separate issues, worktrees and PRs.

## 1. Claim the task

Order: confirm assignment or plan approval, check for overlaps, create the issue if none exists yet, create your worktree (section 2), then push and open the draft PR. Run the overlap check before creating an issue or writing any code. If an open issue, PR or branch already covers the work, resolve the overlap with the maintainer before starting new work.

```shell
gh issue list --repo RoniSeppala/ha-topping-ble --state open
gh pr list --repo RoniSeppala/ha-topping-ble --state open
git ls-remote --heads origin
```

If no issue number was supplied, create a focused issue and record `<N>` from the returned issue URL:

```shell
gh issue create --repo RoniSeppala/ha-topping-ble --title "<title>" --body "<problem, context and acceptance scope>"
gh issue view <N> --repo RoniSeppala/ha-topping-ble --json number,title,url
```

GitHub rejects a PR with no commits, so make an empty first commit, push and open the draft PR. The draft PR makes the assigned work visible.

```shell
git commit --allow-empty -m "chore: start work on #<N>"
git push -u origin <branch>
gh pr create --repo RoniSeppala/ha-topping-ble --draft --base main --title "<title>" --body "Closes #<N>

Agent/tool: <name>
Expected files: <list>"
```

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

Some files change only in one kind of PR. Edit them in any other PR only if your issue says so.

| Files | Changed only by |
| --- | --- |
| Version in `manifest.json`, `pyproject.toml` and `uv.lock` | Release preparation PR |
| Dependencies in `pyproject.toml`, and `uv.lock` | A dedicated dependency PR, one at a time |
| `.github/workflows/*` | `ci/` PRs |
| `AGENTS.md`, `docs/agents/*` | PRs approved by the maintainer |
| `README.md` feature status table | The PR that changes that feature's status (change only your row) |

## 4. Avoid and resolve conflicts

- Keep PRs small. List expected files in your draft PR. Another PR touching the same files is a signal to ask the maintainer.
- Before requesting review and before the final push, fetch `origin`, record the expected remote branch commit as described below, and rebase onto `origin/main`.
- Once local verification passes and the PR body follows the [pull request template](../../.github/pull_request_template.md), push the rebased branch, mark the draft PR ready for review (`gh pr ready`), and monitor CI checks to completion.
- Resolve `uv.lock` conflicts by taking `origin/main`'s file and rerunning `uv lock`. Never merge it by hand.
- Never force-push a branch you did not create. Before rebasing, record the expected remote branch commit SHA and verify it is the revision you intend to replace. After rebasing your own branch, use `git push --force-with-lease=refs/heads/<branch>:<expected-remote-sha> origin HEAD:refs/heads/<branch>`. If the lease fails, investigate the remote changes before retrying.
- If two PRs overlap, the later one rebases onto the earlier one after it merges.

## 5. Hardware testing

- All DX5 II testing is supervised, with one active test session at a time. Concurrent BLE connections remain experimentally unverified, and volume, mute and power state are shared physical state.
- When your task needs the device: finish all offline work (mocks, recorded fixtures, simulated tests) first. Then ask the maintainer "Are you ready to supervise hardware testing for #<N>?" and wait for an explicit yes. Another agent may already be using it.
- Follow the acceptance and stop procedures in [../installation.md](../installation.md) and the safety rules in [../control-protocol.md](../control-protocol.md).
- Do not retry in a loop if the device is busy or disconnects unexpectedly. Stop and report. If you already know another agent is using it, tell the maintainer instead of waiting silently.
- Approval applies to one supervised session. Ask again for a new session or after the maintainer ends one.
- When finished, record in your PR when testing started and ended and the device state you left (power, input, output, volume, mute).

## 6. Handoff

Put unfinished work in the PR description: current state, next step, blockers and commands run. Do not add progress notes, task lists or journals to repository files.
