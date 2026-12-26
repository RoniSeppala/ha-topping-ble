#!/usr/bin/env bash
# Test the committed card in a disposable Home Assistant. Needs Linux or WSL with Docker or Podman.
# Optional argument: a directory for the screenshots.
# Optional variable: E2E_BROWSER=chromium, firefox or webkit runs only the tests of that browser.
set -euo pipefail
cd "$(dirname "$0")/../.."

HOME_ASSISTANT_IMAGE=ghcr.io/home-assistant/home-assistant:2026.12.3@sha256:fa89e5dd48140095bf5294949a4c8fdf5fd1bcf25bd2ef5b94638a68a140bbae
PLAYWRIGHT_IMAGE=mcr.microsoft.com/playwright:v1.66.1-noble@sha256:6e51ecafc37cbc4a35e851b5610767561f89e7f0de7d2e91032b74a24f854199
name="topping-control-e2e-$$"
engine=docker
command -v docker >/dev/null || engine=podman

cleanup() {
    status=$?
    trap '' HUP INT TERM
    if [ "$status" -ne 0 ]; then
        "$engine" logs "$name-ha" 2>&1 | tail -n 40 || true
    fi
    # One at a time: Podman refuses to remove Home Assistant while the browser container uses its network.
    for container in "$name-browser" "$name-ha"; do
        "$engine" rm --force --volumes "$container" >/dev/null || echo "Could not remove the container $container" >&2
    done
    exit "$status"
}
trap cleanup EXIT
trap 'exit 129' HUP
trap 'exit 130' INT
trap 'exit 143' TERM

# Copies instead of mounts: the containers write as root, and change nothing here.
"$engine" create --stop-timeout 0 --name "$name-ha" "$HOME_ASSISTANT_IMAGE" >/dev/null
"$engine" cp frontend/e2e/home-assistant/. "$name-ha:/config"
"$engine" cp custom_components "$name-ha:/config/custom_components"
"$engine" start "$name-ha" >/dev/null

# The shared network makes Home Assistant reachable as localhost, and only there.
"$engine" create --stop-timeout 0 --name "$name-browser" --network "container:$name-ha" --shm-size 1g --workdir /srv \
    "$PLAYWRIGHT_IMAGE" \
    sh -c 'npm ci --ignore-scripts --no-audit --no-fund && npx playwright test --config e2e/playwright.config.ts "$@"' \
    sh ${E2E_BROWSER:+"--project=$E2E_BROWSER"} >/dev/null
tar -C frontend -c package.json package-lock.json tsconfig.json e2e | "$engine" cp - "$name-browser:/srv" >/dev/null
# In the background, because Bash handles a signal only after a command in the foreground has ended.
"$engine" start --attach "$name-browser" &
wait "$!"

if [ "$#" -gt 0 ]; then
    mkdir -p "$1"
    "$engine" cp "$name-browser:/srv/screenshots/." "$1"
fi
