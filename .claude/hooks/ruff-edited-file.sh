#!/usr/bin/env bash
# PostToolUse hook: format and lint the Python file Claude just edited.
# Reads the hook JSON on stdin and uses tool_input.file_path. Uses only the
# commands documented in docs/development.md, scoped to the one file.
file=$(node -e 'let d="";process.stdin.on("data",c=>d+=c).on("end",()=>{try{process.stdout.write(JSON.parse(d).tool_input.file_path||"")}catch(e){}})')
case "$file" in
    *.py) ;;
    *) exit 0 ;;
esac
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
if ! command -v uv >/dev/null 2>&1; then
    echo "ruff hook skipped: uv is not on PATH (see docs/development.md)" >&2
    exit 0
fi
uv run --locked ruff format "$file" >/dev/null 2>&1
if ! out=$(uv run --locked ruff check --fix "$file" 2>&1); then
    printf '%s\n' "$out" >&2
    exit 2
fi
exit 0
