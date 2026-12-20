# Working in parallel

Use this when: several agents (Codex, Antigravity or others) and people work on the repository at the same time. Every agent follows it.

## Principles

- One task = one GitHub issue = one branch = one worktree = one PR.
- The maintainer dispatches issues and supervises the hardware. Do not start a task without an issue number from the maintainer unless it is a tiny change, where the draft PR alone is the claim.

## 1. Claim the task

Order: check, create your worktree (section 2), then push and open the draft PR. Run the check before writing any code. If an open PR or branch already covers the issue, stop and report it to the maintainer.

```shell
gh pr list --repo RoniSeppala/ha-topping-ble --state open --search "#<N>"
git ls-remote --heads origin
```

GitHub rejects a PR with no commits, so make an empty first commit, push and open the draft PR. The draft PR is the claim.

```shell
git commit --allow-empty -m "chore: start work on #<N>"
git push -u origin <branch>
gh pr create --repo RoniSeppala/ha-topping-ble --draft --base main --title "<title>" --body "Closes #<N>

Agent/tool: <name>
Expected files: <list>"
```

The claim ends when the PR is merged or closed. To abandon a task, close the draft PR and say why.

## 2. Isolate your work

Create one worktree per task, from fresh `origin/main`. Use a sibling folder so worktrees never nest inside a checkout.

```shell
git fetch origin
git worktree add ../ha-topping-ble.worktrees/<branch-with-dashes> -b <type>/<short-name> origin/main
cd ../ha-topping-ble.worktrees/<branch-with-dashes>
uv sync --locked
```

- Branch prefixes are listed in [CONTRIBUTING.md](../../CONTRIBUTING.md#development-workflow-and-pull-requests).
- Each worktree has its own `.venv`. Sharing the uv cache is fine.
- Never edit files in, or switch branches of, another agent's worktree or the main checkout.
- After the PR merges: `git worktree remove ../ha-topping-ble.worktrees/<branch-with-dashes>` then `git branch -d <branch>`.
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
- Rebase onto `origin/main` before requesting review and before the final push: `git fetch origin && git rebase origin/main`.
- Resolve `uv.lock` conflicts by taking `origin/main`'s file and rerunning `uv lock`. Never merge it by hand.
- Never force-push a branch you did not create. Use `git push --force-with-lease` only on your own branch after a rebase.
- If two PRs overlap, the later one rebases onto the earlier one after it merges.

## 5. Hardware testing

- All DX5 II testing is supervised. The device accepts one BLE connection, and its volume, mute and power state is shared physical state.
- When your task needs the device: finish all offline work (mocks, recorded fixtures, simulated tests) first. Then ask the maintainer "Are you ready to supervise hardware testing for #<N>?" and wait for an explicit yes. Another agent may already be using it.
- Follow the acceptance and stop procedures in [../installation.md](../installation.md) and the safety rules in [../control-protocol.md](../control-protocol.md).
- Do not retry in a loop if the device is busy or disconnects unexpectedly. Stop and report. If you already know another agent is using it, tell the maintainer instead of waiting silently.
- Approval applies to one supervised session. Ask again for a new session or after the maintainer ends one.
- When finished, record in your PR when testing started and ended and the device state you left (power, input, output, volume, mute).

## 6. Handoff

Put unfinished work in the PR description: current state, next step, blockers and commands run. Do not add progress notes, task lists or journals to repository files.
