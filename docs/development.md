# Development environment

Use this when: setting up, running checks, updating dependencies or changing CI. Native development works on Windows, Linux and macOS. Home Assistant integration tests need Linux (or WSL).

## Commands

Run from the repository root (your worktree) before submitting changes.

| Purpose | Command |
| --- | --- |
| Set up | `uv sync --locked` |
| Lint | `uv run --locked ruff check .` |
| Format check | `uv run --locked ruff format --check .` |
| Auto-fix and format | `uv run --locked ruff check --fix .` then `uv run --locked ruff format .`; review the edits |
| Types | `uv run --locked mypy custom_components/topping_control/protocol.py custom_components/topping_control/control.py tests/unit` |
| Unit, repository and distribution tests | `uv run --locked pytest tests/unit tests/distribution` |
| Dependency audit (advisory) | `uv audit --locked` |
| Whitespace check | `git diff --check` for local edits, `git diff --check origin/main HEAD` for commits |
| Card set up, checks and bundle (in `frontend/`) | `npm ci --ignore-scripts`, `npm run typecheck`, `npm test`, `npm run build`; see [Dashboard card](#dashboard-card) |
| Card in a real Home Assistant (Linux or WSL with Docker or Podman) | `frontend/e2e/run.sh`; see [Browser test](#browser-test) |
| Card dependency audit (advisory, in `frontend/`) | `npm audit` |
| Home Assistant tests (Linux only) | see [Home Assistant integration tests](#home-assistant-integration-tests-linux) |

CI is the final authority: the `CI required` check must pass on the last revision of your PR. Never edit `uv.lock` by hand.

Keep unit tests in `tests/unit/` independent of Home Assistant, and use synthetic data or sanitised recorded responses. The fixtures and what they verify are described in [protocol.md](protocol.md#fixtures-and-verification). See [CONTRIBUTING.md](../CONTRIBUTING.md) for verification categories and hardware safety requirements.

## Prerequisites and setup

Each agent implementation task uses a separate git worktree with its own `.venv` ([parallel work](agents/parallel-work.md#2-isolate-your-work)).

Install Git and uv for your operating system, following the [uv installation guide](https://docs.astral.sh/uv/getting-started/installation/). Use the uv version pinned as `required-version` in `pyproject.toml`; uv refuses to run with any other. Make the `uv` executable available on your shell's `PATH`.

From the repository root, run these commands in PowerShell on Windows or your shell on Linux or macOS.

```shell
uv --version
uv python install
uv sync --locked
uv run --locked python --version
```

uv installs the pinned Python version and creates the project-local `.venv` with the locked development dependencies. An IDE can use `.venv/Scripts/python.exe` on Windows or `.venv/bin/python` on Linux and macOS. The commands in this guide use `uv run`, so manual virtual environment activation is unnecessary.

uv may use a shared per-user cache and managed Python installation. For isolated verification without affecting that installation, set `UV_CACHE_DIR` and `UV_PYTHON_INSTALL_DIR` to disposable absolute paths and use `uv python install --no-bin` to avoid installing command aliases. On Windows, also pass `--no-registry` to avoid registering Python. Keep these environment variables set for subsequent commands in the same shell.

## Environment design and versions

The repository is a non-packaged Python project. uv manages the development environment without building or installing the repository as a Python distribution. Development tools belong to the `dev` dependency group, which uv installs by default. The optional `ha-test` group adds Linux-specific Home Assistant test dependencies. Runtime integration metadata lives in `custom_components/topping_control/manifest.json`.

| File | Responsibility |
| --- | --- |
| `.python-version` | Selects the CPython version |
| `pyproject.toml` | Enforces the Python and uv versions, declares direct development dependencies and configures quality tools |
| `uv.lock` | Records resolved dependency versions, platform markers and distribution hashes |

The direct tools match those used by the targeted Home Assistant release in its `requirements_test.txt` and `requirements_test_pre_commit.txt`. pytest runs the tests, Ruff lints, sorts imports and formats, and mypy checks types in strict mode. coverage measures the Home Assistant tests only.

In the `ha-test` group, the Bleak pin matches the [manifest](https://github.com/home-assistant/core/blob/2026.12.3/homeassistant/components/bluetooth/manifest.json) of the targeted Core Bluetooth integration, which also declares `bleak-retry-connector`. The official test plugin supplies real Home Assistant Core instances, configuration entry helpers and Bluetooth test fixtures. Upgrade the two Home Assistant packages together and recheck the Bluetooth requirements. CI tests only this newest version, not the older minimum for users in `hacs.json`.

Native mypy checks the modules which do not need Home Assistant. The per-module `follow_imports = "skip"` setting applies only when mypy encounters the integration initializer as an imported module. The Linux command names the initializer and checks the complete integration.

## Home Assistant integration tests (Linux)

Use a Linux checkout, including a WSL checkout on Windows, with the same pinned versions. Prefer the Linux filesystem for the checkout and virtual environment when using WSL. Run the following in a Linux shell from the repository root.

```bash
uv --version
uv python install
export UV_PROJECT_ENVIRONMENT=.venv-ha
uv sync --locked --group ha-test
uv run --locked --group ha-test python --version
uv run --locked --group ha-test mypy custom_components tests/integration
uv run --locked --group ha-test coverage run -m pytest -p no:respx -o asyncio_mode=auto tests/integration
uv run --locked --group ha-test coverage run --append -m pytest -p no:respx -o asyncio_mode=auto tests/unit
uv run --locked --group ha-test coverage report
unset UV_PROJECT_ENVIRONMENT
```

The separate `.venv-ha` environment prevents the Home Assistant pytest plugin from affecting native unit tests. The official plugin requires asyncio auto mode for its asynchronous fixtures and requires disabling the standalone respx pytest plugin so that Home Assistant can install its HTTP library alias first. These options apply only to the Home Assistant test command.

The second coverage command adds the unit tests, so that the report covers both. Keep every module above 95 %, as the [quality scale](quality-scale.md) asks. CI does not enforce this: its report covers the integration tests alone, so parts of `protocol.py` and `control.py` that only unit tests exercise appear as missing there.

Tests use the official plugin's temporary Home Assistant configuration directory, mocked Bluetooth infrastructure and synthetic scanners and GATT clients. They never touch physical hardware. Physical compatibility requires separately authorised, supervised hardware verification. The audit in each area also checks every application write against the independent 74-byte status request fixture.

| Test file | Covers |
| --- | --- |
| `tests/integration/test_config_flow.py` | Discovery confirmation, manual selection, validation, options |
| `tests/integration/test_transport.py` | GATT transactions, fragments, failures, 100 transactions with recovery |
| `tests/integration/test_local_adapter.py` | Connections through a local adapter: requests of the device, connection interval, choice of the path, fallback, cancellation |
| `tests/integration/test_lifecycle.py` | Entities, registries, polling intervals, pause, reload, backoff, cleanup |
| `tests/integration/test_persistent.py` | Persistent subscriptions, events, reconciliation, standby and wake, recovery |
| `tests/integration/test_status_sensors.py` | Labelled, sampling rate and raw read-only status sensors, unknown and invalid values, disabled-by-default diagnostics |
| `tests/integration/test_control.py` | Opt-in power, volume, mute, input, output, display, filter and polarity controls, coalescing, write audit, expiry, read-only recovery after uncertain control |
| `tests/integration/test_enabled_choices.py` | The action that sets the enabled choices of a range: exact masks, refusals, waiting and recovery |
| `tests/integration/test_frontend.py` | Serving and loading the dashboard card and its texts, also without a reachable device |
| `tests/integration/test_issues.py` | Messages under Repairs: when they appear, what does not cause them, and when they disappear |
| `tests/integration/test_queue.py` | Changes requested while another one is running: order, replacement, cancellation, mute, standby, limits |
| `tests/integration/test_peq_edit.py` | The actions that change a PEQ filter or the preamp: exact changes of a complete simulated slot, refusals without a write, boost limit, lost connections, late replies, waiting and merging |
| `tests/integration/test_peq_profiles.py` | The actions that add, rename and export PEQ profiles: both frames and what may not go between them, refusals without a write, uncertain results, names, private data |
| `tests/integration/test_input_level.py` | The WebSocket command for the input level: subscribers, answers to the device, reconnection, standby, reload, permission, slow clients |
| `tests/integration/test_requests.py` | Pending values, repeated requests, and the reason why control is unavailable |
| `tests/integration/test_recall.py` | Changes that can recall a louder level, and the option that allows them |
| `tests/integration/test_interrupted.py` | Changes that the end of the entry interrupts |
| `tests/integration/test_lost_proxy.py` | Release of a connection through a proxy that disappears |
| `tests/integration/test_option_values.py` | Fixed values of options and states, and their English texts |
| `tests/integration/test_peq.py` | The PEQ query, its sensor, and what may change while the PEQ is unknown |
| `tests/integration/test_diagnostics.py` | Configuration-entry diagnostics download, identifier redaction, unavailable states, zero-I/O and lock-free guarantees |

Add a row when you add a test file. Recorded responses are replayed from the fixtures described in [protocol.md](protocol.md#fixtures-and-verification).

## Dashboard card

The TypeScript and Lit source of the card is in `frontend/`. You need Node.js only when you change the card. `frontend/.node-version` selects the version that CI uses. Run the commands from `frontend/`.

```shell
npm ci --ignore-scripts
npm run typecheck
npm run build
npm test
```

The build writes `custom_components/topping_control/frontend/topping-control-card.js`, one minified ES module that contains Lit. The licence of Lit is next to it in `LICENSE-lit.txt`. The bundle is committed because the Marketplace installs the repository files as they are. Never edit it by hand: rebuild it after every change to the source or dependencies, and commit both together. CI rebuilds it and fails if the result differs. The tests also read the committed bundle, so build before you test.

The texts of the cards are in `custom_components/topping_control/frontend/translations/`, one JSON file per language. `en.json` is the source and part of the bundle, so rebuild after changing it. The card loads the file of the user's language when it is needed, and shows the English text for everything that is missing or unusable. Values are put into placeholders such as `{name}`, which every language has to keep. Read `text` when something is rendered, never when a module is loaded, because the language can change later.

Every direct dependency in `frontend/package.json` has an exact version, and `frontend/package-lock.json` records the complete resolution. For an approved upgrade, check the version against its upstream source, edit `package.json`, run `npm install --ignore-scripts` with the npm version that comes with the selected Node.js, and rebuild. Never edit the lockfile by hand. No dependency needs its installation script, so leave them disabled.

`npm audit` queries an external vulnerability database and is advisory. Handle findings in the same way as those of `uv audit`. Only Lit is part of the bundle. The other packages are development tools.

### Rules for the cards

One TypeScript and Lit source and one committed bundle, served by the integration, so that one installation and one release cover both ([#67](https://github.com/RoniSeppala/ha-topping-control/issues/67)). npm needs no tool beyond Node, and esbuild is the only bundler. The address of the bundle ends with the version from `manifest.json`, so preparing a release needs no rebuild.

These apply to every change of a card, because a card must never make the sound louder by itself:

- The card calls only the standard services of the existing entities (switch, number, select, button) and these actions of the integration: `set_enabled_choices` for the [enabled choices](usage.md#enabled-choices), `set_peq_filter` and `set_peq_preamp` for the [filters](usage.md#edit-the-peq-filters), and `add_peq_profile`, `rename_peq_profile` and `export_peq_profile` for the [profiles](usage.md#manage-the-peq-profiles). It relies only on the [documented keys and attributes](usage.md#what-dashboards-can-rely-on). Checks of firmware, limits, volume step and outdated values stay in the integration.
- Controls follow the state of their entity, and show a requested value as unconfirmed while the attribute `pending` is true. An unavailable or unknown entity is shown as such and offers no action, with the reason from **Control state**.
- The volume range, step and maximum come from `min`, `max`, `step` and `effective_maximum_db` of the entity, never from the settings of the card.
- Volume is sent on release or an explicit step press, not while dragging. The same applies to the values of a filter, and a typed number is sent only when it is confirmed with Enter or by leaving the field.
- A held slider or dial lets go without sending as soon as its value changes elsewhere. The rest of the gesture is ignored.
- The ranges, steps, types and permitted boost of the filters come from the attribute `limits`. The card calculates the boost only to explain a refusal before sending. The integration decides.
- A new PEQ profile can be louder, so it is added only with a button that names the action, below the warning, and never with Enter. The card sends an action for a profile once. The integration checks the name and the text, and the card shows its error.
- The card subscribes to the input level only while it is visible, and draws it without rendering the card for each event. All cards of a page share one subscription per device.
- A handle that is dragged, such as that of the dial, is an HTML element with `touch-action: none`. Chromium ignores `touch-action` on shapes inside an SVG, and then scrolls the page instead. Everything else on a card lets the page scroll.
- Five cards have the volume, and four extra cards have one purpose each. An extra card does not repeat the volume, the routes or the power button.
- `getCardSize` is the height of the card in a column of 500 px, divided by 50 and rounded up. Measure it again when the content of a card changes.
- A card is set up by its device, with [no entity overrides](roadmap.md#settled-decisions).

### Browser test

`frontend/e2e/run.sh` starts the Home Assistant container of the targeted version with the integration, an invented device address and paused monitoring, so it needs no Bluetooth. Playwright then adds and operates the committed card in Chromium, Firefox and WebKit. Build the card first.

In Chromium, it also shows every card, the editor of the filters, the forms of the PEQ profiles, the setup and the options in all languages. For the editor and these forms, the tests answer the actions and the subscription to the input level themselves. The test fails if a text is missing, or if a text on a card is cut off or covers something else. It cannot tell whether a translation is good.

```shell
frontend/e2e/run.sh
frontend/e2e/run.sh <directory>
E2E_BROWSER=firefox frontend/e2e/run.sh
```

With a directory, the script also saves screenshots for a review: the cards, the add-card menu, the editor, and the cards, setup and options in every language. The device states in them are invented. `E2E_BROWSER` runs only the tests of `chromium`, `firefox` or `webkit`. CI runs the three at the same time, each in its own Home Assistant. The pictures in the README and in [cards.md](cards.md) are from a test installation with a simulated device. The script uses Docker, or Podman if there is no `docker` command. It publishes no port, and removes its containers also when a test fails or you stop it with Ctrl+C. CI tests it only with Docker. The images are pinned by digest. Update the Home Assistant image together with the `ha-test` group, which a repository test checks, and the Playwright image together with `@playwright/test`.

## Continuous integration

The [CI workflow](../.github/workflows/ci.yml) runs on every pull request and push to `main`, including documentation changes. Superseded runs are cancelled. A run takes several minutes, so [push rarely](agents/parallel-work.md#4-push-rarely-avoid-and-resolve-conflicts).

| Job | Verification |
| --- | --- |
| Native (Windows, Linux, macOS) | Locked installation, Ruff lint and format checks, strict mypy, and unit, repository and distribution tests |
| Home Assistant (Linux) | Locked isolated installation, strict mypy, integration tests and their branch coverage |
| Card (Linux) | Locked installation, strict type check, unit tests, and a rebuild that must reproduce the committed bundle |
| Card in Home Assistant (Chromium, Firefox, WebKit) | The committed cards in the pinned Home Assistant version on Linux, with one job for each browser. Chromium also shows the cards, setup and options in every language |
| Repository validation | Whitespace, conflict markers, metadata, offline documentation links, workflow syntax and security, and secret scanning |
| HACS validation | Official integration-category repository validator at the exact PR head or pushed commit |
| Dependency audit (advisory) | Known Python and card dependency vulnerabilities and adverse package statuses |
| CI required | Requires every mandatory job to succeed, including all native platforms |

Repository tests verify consistent Python version settings, strict JSON syntax, ignore rules, the ownership map and the absence of tracked ignored files. Distribution tests verify that the committed Git source archive contains the complete integration. Hassfest validates the integration manifest. The `local_polling` classification describes the default periodic local status retrieval; opt-in persistent mode also receives unsolicited notifications. Native tests include the protocol and notification assembler, and the Linux Home Assistant job checks all integration modules and simulated transactions.

The HACS job runs the [official validator](https://www.hacs.dev/docs/publish/action/) container with category integration, the exact commit SHA in REPOSITORY_REF and the read-only workflow token. It validates the head repository on pull requests and the pushed main revision on pushes. The immutable [published image digest](https://github.com/hacs/action/pkgs/container/action) is pinned in the workflow. For upgrades, check the published digest and review the upstream validator entrypoint for input and reference handling before updating the pin. No checks are ignored.

The workflow uses full commit SHA pins for actions and immutable image digests for the published validator containers. Checkout credentials are not persisted. Jobs use minimal token permissions, GitHub-hosted runners and explicit timeouts. Shared dependency caching is disabled.

### Repository validation locally (Linux)

Install Docker using the [official installation guide](https://docs.docker.com/engine/install/) or use an existing Linux Docker environment. Use a disposable clean checkout for container validation.

The workflow defines the authoritative image references and commands. Copy the corresponding image variables and commands from the repository validation job into a Bash shell at the checkout root. The validators are:

| Validator | Purpose |
| --- | --- |
| [Hassfest](https://github.com/home-assistant/core/pkgs/container/hassfest) | Home Assistant metadata |
| [Lychee](https://github.com/lycheeverse/lychee) | Repository-relative documentation links, offline |
| [actionlint](https://github.com/rhysd/actionlint) | Workflow syntax and expressions |
| [zizmor](https://github.com/zizmorcore/zizmor) | Workflow security, offline |
| [Gitleaks](https://github.com/gitleaks/gitleaks) | Secret scanning of checked-out files and reachable Git history, fully redacted |

For an approved validator upgrade, verify the release and its published digest using `docker buildx imagetools inspect <image>:<version>`. Update the image reference in the workflow. Keep Hassfest aligned with the targeted Home Assistant release. Review upstream changes and validate the new version against both valid inputs and representative failures.

`uv audit --locked` queries an external vulnerability database and is advisory. Investigate findings, affected dependency versions, available fixes and applicability. Document the disposition in the pull request and review intentional dependency updates. For security findings, inspect redacted diagnostics and do not publish secret values. If an actual credential is exposed, revoke or rotate it and coordinate remediation of the affected history.

### Required check on GitHub

After CI has completed successfully, the maintainer can configure the stable `CI required` status check for `main`. In repository settings, edit the existing branch protection rule or ruleset for `main`, enable required status checks and select `CI required` from GitHub Actions. Preserve the existing protections and save the rule. Verify the check is required on a subsequent pull request. See the [GitHub required status checks guide](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks).

## Dependency updates

Treat the Python, uv and direct tool versions as deliberate project choices. Check compatibility with the targeted Home Assistant version before upgrading. For an approved Python or uv upgrade, update the corresponding pins in `pyproject.toml` and `.python-version` as applicable. When the Python minor version changes, also adjust the Ruff and mypy target versions. For tool upgrades, edit the dependency groups in `pyproject.toml`.

Regenerate the lockfile with the chosen uv version and verify the resulting environment.

```shell
uv lock
uv sync --locked
```

On Linux, also recreate the Home Assistant environment and run its checks using the commands above.

For an intentional transitive dependency update, use `uv lock --upgrade-package <package-name>` and review the resulting resolution. Review and commit `uv.lock` alongside any dependency declaration changes. Run all quality checks and recreate the environment from a clean checkout after significant changes.

## Troubleshooting

- If `uv` is missing or rejects its version, check `uv --version` and install the pinned release before continuing.
- If the Python interpreter is missing, rerun `uv python install` from the repository root and confirm `uv run --locked python --version`.
- If `uv sync --locked` reports that the lockfile needs updating, check whether you have local dependency changes or an incomplete checkout. Restore the matching declarations and lockfile, or regenerate the lockfile only when intentionally changing dependencies.
- If the IDE or shell is using the wrong interpreter, check the selected `.venv` interpreter and run commands through `uv run --locked`.
- If Home Assistant fixtures are missing or native tests load the Home Assistant plugin, check `UV_PROJECT_ENVIRONMENT` and the selected dependency group. Use `.venv-ha` with `--group ha-test` on Linux and unset the environment variable before returning to native development.
- If the Home Assistant plugin fails to initialise, check the Home Assistant package versions and the `-p no:respx -o asyncio_mode=auto` pytest options. Retain the upstream fixture cleanup checks when investigating lingering tasks or timers.
- If the virtual environment is damaged, close processes using it, confirm that `.venv` is the disposable environment inside your checkout, remove that directory and run `uv sync --locked` again.
- If downloads fail, check network access to the Python distribution host and package index. Keep TLS certificate verification enabled.
