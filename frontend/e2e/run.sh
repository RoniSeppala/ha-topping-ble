#!/usr/bin/env bash
# Test the committed card in a disposable Home Assistant. Needs Linux or WSL with Docker.
# Optional argument: a directory for the screenshots.
# Optional variable: E2E_BROWSER=chromium, firefox or webkit runs only the tests of that browser.
set -euo pipefail
cd "$(dirname "$0")/../.."

HOME_ASSISTANT_IMAGE=ghcr.io/home-assistant/home-assistant:2026.12.2@sha256:03c0f60f78b6957be16883a996aca11ba3b8bb9cdde4110e6f926a85cdcb2c6d
PLAYWRIGHT_IMAGE=mcr.microsoft.com/playwright:v1.66.1-noble@sha256:6e51ecafc37cbc4a35e851b5610767561f89e7f0de7d2e91032b74a24f854199
name="topping-control-e2e-$$"

cleanup() {
    status=$?
    if [ "$status" -ne 0 ]; then
        docker logs "$name-ha" 2>&1 | tail -n 40 || true
    fi
    docker rm --force --volumes "$name-browser" "$name-ha" >/dev/null 2>&1 || true
}
trap cleanup EXIT

# Copies instead of mounts: the containers write as root, and change nothing here.
docker create --name "$name-ha" "$HOME_ASSISTANT_IMAGE" >/dev/null
docker cp --quiet frontend/e2e/home-assistant/. "$name-ha:/config"
docker cp --quiet custom_components "$name-ha:/config/custom_components"
docker start "$name-ha" >/dev/null

# The shared network makes Home Assistant reachable as localhost, and only there.
docker create --name "$name-browser" --network "container:$name-ha" --shm-size 1g --workdir /srv \
    "$PLAYWRIGHT_IMAGE" \
    sh -c 'npm ci --ignore-scripts --no-audit --no-fund && npx playwright test --config e2e/playwright.config.ts "$@"' \
    sh ${E2E_BROWSER:+"--project=$E2E_BROWSER"} >/dev/null
tar -C frontend -c package.json package-lock.json tsconfig.json e2e | docker cp - "$name-browser:/srv" >/dev/null
docker start --attach "$name-browser"

if [ "$#" -gt 0 ]; then
    mkdir -p "$1"
    docker cp --quiet "$name-browser:/srv/screenshots/." "$1"
fi
