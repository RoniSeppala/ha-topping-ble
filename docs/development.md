# Development environment

This guide covers native development on Windows, Linux and macOS, with a separate Linux environment for Home Assistant integration tests.

## Prerequisites and setup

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

The Linux Home Assistant test group additionally pins `homeassistant==2026.12.2` and `pytest-homeassistant[bluetooth]==2026.12.2`. The official test plugin supplies real Home Assistant Core instances, configuration entry helpers and Bluetooth test fixtures. Upgrade the two Home Assistant packages together.

## Development commands

Run the following checks from the repository root before submitting changes.

```shell
uv sync --locked
uv run --locked ruff check .
uv run --locked ruff format --check .
uv run --locked mypy tests/unit
uv run --locked pytest tests/unit
```

Ruff checks syntax-related style, undefined names and other Pyflakes rules, and import ordering. mypy checks the typed test code. The smoke tests confirm the interpreter and execution of synchronous and asynchronous tests. Keep native unit tests in `tests/unit/` and use synthetic data for isolated verification. See [CONTRIBUTING.md](../CONTRIBUTING.md) for verification categories and hardware safety requirements.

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

Tests use the official plugin's temporary Home Assistant configuration directory and synthetic entries. They exercise real integration discovery, the aborting configuration flow and translation, entry setup, reload, unload and removal, and independent entries. The fixtures isolate external network access and detect lingering tasks and timers. Registry checks ensure the integration introduces no devices or entities, and the tests check that Bluetooth is never set up. No device communication occurs.

The integration's lifecycle currently allocates no device resources. Subsequent milestones will introduce discovery and read-only BLE communication through Home Assistant's Bluetooth infrastructure once device-specific evidence is available. Tests of physical compatibility will require separately authorised hardware verification.

## Continuous integration

The [CI workflow](../.github/workflows/ci.yml) runs on pull requests and pushes to `main`. Windows, Linux and macOS jobs install the locked native dependencies, run Ruff lint and format checks, strict mypy and unit tests. A separate Linux job installs the locked Home Assistant test group, type-checks the integration and its tests, and runs the integration suite. Check the workflow results on the pull request before merging.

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
