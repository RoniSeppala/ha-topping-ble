# Development environment

This guide covers native development on Windows, Linux and macOS. The initial environment supports Python unit tests and static quality checks. Home Assistant integration testing will be established separately on Linux. Native Windows verification is the initial baseline, with automated cross-platform verification to follow.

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

The repository is a non-packaged Python project. uv manages the development environment without building or installing the repository as a Python distribution. Development tools belong to the single `dev` dependency group, which uv installs by default. This keeps tooling separate from the future integration's runtime requirements.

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

Matching these versions helps prepare for the future Home Assistant test environment. Compatibility with the complete Home Assistant dependency set will be verified when that environment is introduced.

## Development commands

Run the following checks from the repository root before submitting changes.

```shell
uv sync --locked
uv run --locked ruff check .
uv run --locked ruff format --check .
uv run --locked mypy tests
uv run --locked pytest tests/unit
```

Ruff checks syntax-related style, undefined names and other Pyflakes rules, and import ordering. mypy checks the typed test code. The smoke tests confirm the interpreter and execution of synchronous and asynchronous tests. Keep native unit tests in `tests/unit/` and use synthetic data for isolated verification. See [CONTRIBUTING.md](../CONTRIBUTING.md) for verification categories and hardware safety requirements.

To apply import and other safe lint fixes and format code, run the following, review the edits and rerun the checks.

```shell
uv run --locked ruff check --fix .
uv run --locked ruff format .
```

## Dependency updates

Treat the Python, uv and direct tool versions as deliberate project choices. Check compatibility with the targeted Home Assistant version before upgrading. For an approved Python or uv upgrade, update the corresponding pins in `pyproject.toml` and `.python-version` as applicable. When upgrading Python, also update the interpreter assertion in `tests/unit/test_environment.py` and adjust the Ruff and mypy target versions if the Python minor version changes. For tool upgrades, edit the `dev` group in `pyproject.toml`.

Regenerate the lockfile with the chosen uv version and verify the resulting environment.

```shell
uv lock
uv sync --locked
```

For an intentional transitive dependency update, use `uv lock --upgrade-package <package-name>` and review the resulting resolution. Review and commit `uv.lock` alongside any dependency declaration changes. Run all quality checks and recreate the environment from a clean checkout after significant changes.

## Troubleshooting

- If `uv` is missing or rejects its version, check `uv --version` and install the pinned release before continuing.
- If the Python interpreter is missing, rerun `uv python install` from the repository root and confirm `uv run --locked python --version`.
- If `uv sync --locked` reports that the lockfile needs updating, check whether you have local dependency changes or an incomplete checkout. Restore the matching declarations and lockfile, or regenerate the lockfile only when intentionally changing dependencies.
- If the IDE or shell is using the wrong interpreter, check the selected `.venv` interpreter and run commands through `uv run --locked`.
- If the virtual environment is damaged, close processes using it, confirm that `.venv` is the disposable environment inside your checkout, remove that directory and run `uv sync --locked` again.
- If downloads fail, check network access to the Python distribution host and package index. Keep TLS certificate verification enabled.
