#!/usr/bin/env bash
# PostToolUse hook: format and lint the Python file Claude just edited.
#
# Acts only on *.py files inside a checkout or worktree of this project and
# skips files that Ruff excludes (for example .venv). Unused imports (F401)
# are never removed automatically: Claude often adds an import in one edit
# and its first use in the next. Remaining findings are reported to Claude on
# stderr with exit 2; the edit itself is never undone. Uses only the commands
# documented in docs/development.md, scoped to the one file.

input=$(cat)

if ! command -v uv >/dev/null 2>&1; then
    echo "ruff hook skipped: uv is not on PATH (see docs/development.md)" >&2
    exit 0
fi

# Print "<project root>\n<file>" for a *.py file inside this project, else nothing.
read -r -d '' locate <<'PY'
import json
import sys
from pathlib import Path

try:
    data = json.loads(sys.stdin.buffer.read().decode("utf-8"))
    raw = data["tool_input"]["file_path"]
    cwd = data.get("cwd") or "."
except Exception:
    sys.exit(0)
if not isinstance(raw, str) or not raw.endswith(".py"):
    sys.exit(0)
path = Path(raw)
if not path.is_absolute():
    path = Path(str(cwd)) / path
path = path.resolve()
if not path.is_file():
    sys.exit(0)
for parent in path.parents:
    if (parent / ".git").exists():
        if (parent / "pyproject.toml").is_file() and (
            parent / "custom_components/topping_control/manifest.json"
        ).is_file():
            sys.stdout.buffer.write(f"{parent.as_posix()}\n{path.as_posix()}".encode())
        break
PY

cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
target=$(printf '%s' "$input" | uv run --locked --quiet python -I -c "$locate") || exit 0
[ -n "$target" ] || exit 0
root=$(printf '%s\n' "$target" | sed -n 1p)
file=$(printf '%s\n' "$target" | sed -n 2p)
cd "$root" || exit 0

uv run --locked --quiet ruff format --force-exclude "$file" >/dev/null 2>&1
if ! out=$(uv run --locked --quiet ruff check --fix --unfixable F401 --force-exclude "$file" 2>&1); then
    printf '%s\n' "$out" >&2
    exit 2
fi
exit 0
