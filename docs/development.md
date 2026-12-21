# Development environment

Use this when: setting up, running checks, updating dependencies or changing CI. Native development works on Windows, Linux and macOS. Home Assistant integration tests need Linux (or WSL).

## Quick reference

Run from the repository root (your worktree). Pinned versions: uv 0.13.17, CPython 3.14.10.

| Purpose | Command |
| --- | --- |
| Set up | `uv sync --locked` |
| Lint | `uv run --locked ruff check .` |
| Format check | `uv run --locked ruff format --check .` |
| Auto-fix and format | `uv run --locked ruff check --fix .` then `uv run --locked ruff format .` |
| Types | `uv run --locked mypy custom_components/topping_ble/protocol.py tests/unit` |
| Unit tests | `uv run --locked pytest tests/unit` |
| Repository tests | `uv run --locked pytest tests/unit/test_repository.py tests/distribution` |
| Dependency audit (advisory) | `uv audit --locked` |
| Whitespace check | `git diff --check origin/main HEAD` |
| Home Assistant tests (Linux only) | see [Home Assistant integration tests](#home-assistant-integration-tests-linux) |

CI is the final authority: the `CI required` check must pass on the last revision of your PR. Never edit `uv.lock` by hand.

This guide covers native development on Windows, Linux and macOS, with a separate Linux environment for Home Assistant integration tests.

## Prerequisites and setup

Each agent implementation task uses a separate git worktree with its own `.venv` ([parallel work](agents/parallel-work.md#2-isolate-your-work)).

Install Git and [uv 0.13.17](https://github.com/astral-sh/uv/releases/tag/0.13.17) for your operating system, following the [uv installation guide](https://docs.astral.sh/uv/getting-started/installation/). Make the `uv` executable available on your shell's `PATH`. If you already have uv installed, ensure it matches the required version.

From the repository root, run these commands in PowerShell on Windows or your shell on Linux or macOS.

```shell
uv --version
uv python install
uv sync --locked
uv run --locked python --version
```

Expect uv 0.13.17 and CPython 3.14.10. uv installs the pinned Python version and creates the project-local `.venv` with the locked development dependencies. An IDE can use `.venv/Scripts/python.exe` on Windows or `.venv/bin/python` on Linux and macOS. The commands in this guide use `uv run`, so manual virtual environment activation is unnecessary.

uv may use a shared per-user cache and managed Python installation. For isolated verification without affecting that installation, set `UV_CACHE_DIR` and `UV_PYTHON_INSTALL_DIR` to disposable absolute paths and use `uv python install --no-bin` to avoid installing command aliases. On Windows, also pass `--no-registry` to avoid registering Python. Keep these environment variables set for subsequent commands in the same shell.

## Environment design and versions

The repository is a non-packaged Python project. uv manages the development environment without building or installing the repository as a Python distribution. Development tools belong to the `dev` dependency group, which uv installs by default. The optional `ha-test` group adds Linux-specific Home Assistant test dependencies. Runtime integration metadata lives in `custom_components/topping_ble/manifest.json`.

| File | Responsibility |
| --- | --- |
| `.python-version` | Selects CPython 3.14.10 |
| `pyproject.toml` | Enforces the Python and uv versions, declares direct development dependencies and configures quality tools |
| `uv.lock` | Records resolved dependency versions, platform markers and distribution hashes |

The direct tools match those used by Home Assistant 2026.12.2 in its [test requirements](https://github.com/home-assistant/core/blob/2026.12.2/requirements_test.txt) and [pre-commit requirements](https://github.com/home-assistant/core/blob/2026.12.2/requirements_test_pre_commit.txt).

| Tool | Version | Purpose |
| --- | --- | --- |
| pytest | 9.2.0 | Unit testing |
| pytest-asyncio | 1.5.0 | Asynchronous tests using explicit `@pytest.mark.asyncio` markers |
| Ruff | 0.17.5 | Linting, import sorting and formatting |
| mypy | 2.4.1 | Strict static type checking |

The Linux Home Assistant test group additionally pins `homeassistant==2026.12.2`, `pytest-homeassistant[bluetooth]==2026.12.2` and `bleak==3.0.2`. The Bleak pin matches the targeted Core Bluetooth integration's [manifest](https://github.com/home-assistant/core/blob/2026.12.2/homeassistant/components/bluetooth/manifest.json), which also declares `bleak-retry-connector==4.7.1`. The official test plugin supplies real Home Assistant Core instances, configuration entry helpers and Bluetooth test fixtures. Upgrade the two Home Assistant packages together and recheck the Bluetooth requirements.

## Development commands

Run the following checks from the repository root before submitting changes.

```shell
uv sync --locked
uv run --locked ruff check .
uv run --locked ruff format --check .
uv run --locked mypy custom_components/topping_ble/protocol.py tests/unit
uv run --locked pytest tests/unit
```

Ruff checks syntax-related style, undefined names and other Pyflakes rules, and import ordering. Strict mypy checks the transport-independent protocol module and typed unit tests. The per-module `follow_imports = "skip"` setting applies only when mypy encounters the integration initializer as an imported module, allowing native checks without Home Assistant. The Linux Home Assistant command explicitly includes the initializer and retains strict checking of the complete integration. The smoke tests confirm the interpreter and execution of synchronous and asynchronous tests. Keep native unit tests in `tests/unit/` and use synthetic data and sanitised recorded responses for isolated verification. The status fixtures include recorded JSON, a synthetic single-frame response, the exact recorded numbered notifications and a synthetic unsolicited envelope. Production assembler tests replay their bytes across arbitrary notification boundaries and exercise malformed sequences, interleaving and resource limits. See [protocol.md](protocol.md#fixtures-and-verification). See [CONTRIBUTING.md](../CONTRIBUTING.md) for verification categories and hardware safety requirements.

To apply import and other safe lint fixes and format code, run the following, review the edits and rerun the checks.

```shell
uv run --locked ruff check --fix .
uv run --locked ruff format .
```

## Home Assistant integration tests (Linux)

Use a Linux checkout, including a WSL checkout on Windows, with the same pinned uv and CPython versions. Prefer the Linux filesystem for the checkout and virtual environment when using WSL. Run the following in a Linux shell from the repository root.

```bash
uv --version
uv python install
export UV_PROJECT_ENVIRONMENT=.venv-ha
uv sync --locked --group ha-test
uv run --locked --group ha-test python --version
uv run --locked --group ha-test mypy custom_components tests/integration
uv run --locked --group ha-test pytest -p no:respx -o asyncio_mode=auto tests/integration
unset UV_PROJECT_ENVIRONMENT
```

The separate `.venv-ha` environment prevents the Home Assistant pytest plugin from affecting native unit tests. The official plugin requires asyncio auto mode for its asynchronous fixtures and requires disabling the standalone respx pytest plugin so that Home Assistant can install its HTTP library alias first. These options apply only to the Home Assistant test command. Native tests retain strict asyncio mode and explicit async markers.

Tests use the official plugin's temporary Home Assistant configuration directory, mocked Bluetooth infrastructure and synthetic scanners and GATT clients. They never touch physical hardware. Physical compatibility requires separately authorised, supervised hardware verification. The audit in each area also checks every application write against the independent 74-byte status request fixture.

| Test file | Covers |
| --- | --- |
| `tests/integration/test_config_flow.py` | Discovery confirmation, manual selection, validation, options |
| `tests/integration/test_transport.py` | GATT transactions, fragments, failures, 100 transactions with recovery |
| `tests/integration/test_lifecycle.py` | Entities, registries, polling intervals, pause, reload, backoff, cleanup |
| `tests/integration/test_persistent.py` | Persistent subscriptions, events, reconciliation, standby and wake, recovery |
| `tests/integration/test_status_sensors.py` | Labelled and raw read-only status sensors, unknown and invalid values, disabled-by-default diagnostics |
| `tests/integration/test_control.py` | Opt-in power, volume, mute, input and output controls, coalescing, write audit, expiry, read-only recovery after uncertain control |
| `tests/integration/test_diagnostics.py` | Configuration-entry diagnostics download, identifier redaction, unavailable states, zero-I/O and lock-free guarantees |

Add a row when you add a test file. Recorded responses are replayed from the fixtures described in [protocol.md](protocol.md#fixtures-and-verification).

## Continuous integration

The [CI workflow](../.github/workflows/ci.yml) runs on every pull request and push to `main`, including documentation changes. Superseded runs are cancelled.

| Job | Verification |
| --- | --- |
| Native (Windows, Linux, macOS) | Locked installation, interpreter, Ruff lint and format checks, strict mypy and unit tests |
| Home Assistant (Linux) | Locked isolated installation, interpreter, strict mypy and integration tests |
| Repository validation | Whitespace, conflict markers, metadata, offline documentation links, workflow syntax and security, secret scanning and repository tests |
| HACS validation | Official integration-category repository validator at the exact PR head or pushed commit |
| Dependency audit (advisory) | Known dependency vulnerabilities and adverse package statuses |
| CI required | Requires every mandatory job to succeed, including all native platforms |

Repository tests verify consistent Python version settings, required files, strict JSON syntax, ignore rules and the absence of tracked ignored files. Hassfest validates the integration manifest. The `local_polling` classification describes the default periodic local status retrieval; opt-in persistent mode also receives unsolicited notifications. Native tests include the protocol and notification assembler, and the Linux Home Assistant job checks all integration modules and simulated transactions.

The HACS job runs the [official validator](https://www.hacs.dev/docs/publish/action/) container with category integration, the exact commit SHA in REPOSITORY_REF and the read-only workflow token. It validates the head repository on pull requests and the pushed main revision on pushes. The immutable [published image digest](https://github.com/hacs/action/pkgs/container/action) is pinned in the workflow. For upgrades, check the published digest and review the upstream validator entrypoint for input and reference handling before updating the pin. No checks are ignored. The repository job also tests the committed Git source archive using `uv run --locked pytest tests/distribution`, including integration modules, translations, brand assets and HACS metadata.

The workflow uses full commit SHA pins for actions and immutable image digests for the published validator containers. Checkout credentials are not persisted. Jobs use minimal token permissions, GitHub-hosted runners and explicit timeouts. Shared dependency caching is disabled.

### Repository validation locally (Linux)

Install Docker using the [official installation guide](https://docs.docker.com/engine/install/) or use an existing Linux Docker environment. Use a disposable clean checkout for container validation. Run the repository tests using the native commands above. Run `git diff --check` and `git diff --cached --check` for local edits, and `git diff --check origin/main HEAD` for committed branch changes.

The workflow defines the authoritative image references and commands. Copy the corresponding image variables and commands from the repository validation job into a Bash shell at the checkout root. The validators are:

| Validator | Release | Purpose |
| --- | --- | --- |
| [Hassfest](https://github.com/home-assistant/core/pkgs/container/hassfest) | 2026.12.2 | Home Assistant metadata |
| [Lychee](https://github.com/lycheeverse/lychee) | 0.23.0 | Repository-relative documentation links, offline |
| [actionlint](https://github.com/rhysd/actionlint) | 1.7.7 | Workflow syntax and expressions |
| [zizmor](https://github.com/zizmorcore/zizmor) | 1.31.1 | Workflow security, offline |
| [Gitleaks](https://github.com/gitleaks/gitleaks) | 8.24.2 | Secret scanning of checked-out files and reachable Git history, fully redacted |

For an approved validator upgrade, verify the release and its published digest using `docker buildx imagetools inspect <image>:<version>`. Update the image reference in the workflow and the release in this table. Keep Hassfest aligned with the targeted Home Assistant release. Review upstream changes and validate the new version against both valid inputs and representative failures.

Run the dependency audit with the pinned uv version:

```shell
uv audit --locked
```

The audit queries an external vulnerability database and is advisory. Investigate findings, affected dependency versions, available fixes and applicability. Document the disposition in the pull request and review intentional dependency updates. For security findings, inspect redacted diagnostics and do not publish secret values. If an actual credential is exposed, revoke or rotate it and coordinate remediation of the affected history.

### Required check on GitHub

After CI has completed successfully, the maintainer can configure the stable `CI required` status check for `main`. In repository settings, edit the existing branch protection rule or ruleset for `main`, enable required status checks and select `CI required` from GitHub Actions. Preserve the existing protections and save the rule. Verify the check is required on a subsequent pull request. See the [GitHub required status checks guide](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks).

## Dependency updates

Treat the Python, uv and direct tool versions as deliberate project choices. Check compatibility with the targeted Home Assistant version before upgrading. For an approved Python or uv upgrade, update the corresponding pins in `pyproject.toml` and `.python-version` as applicable. When upgrading Python, also update the interpreter assertion in `tests/unit/test_environment.py` and adjust the Ruff and mypy target versions if the Python minor version changes. For tool upgrades, edit the `dev` group in `pyproject.toml`.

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
