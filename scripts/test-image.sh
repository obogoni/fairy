#!/usr/bin/env bash
# Proves the Docker image (server.md). Usage: scripts/test-image.sh serve|contents|bad-config
set -euo pipefail
mode="${1:?usage: $0 serve|contents|bad-config}"
image="fairy:test"
docker build --quiet --tag "$image" . >/dev/null

# Values that make the config valid; the database isn't needed for these checks.
env_args=(
  -e DATABASE_URL="postgres://fairy_app:x@127.0.0.1:1/none"
  -e PUBLIC_URL="https://fairy.example"
  -e GOOGLE_ISSUER="https://accounts.example"
  -e GOOGLE_CLIENT_ID="client-id"
  -e GOOGLE_CLIENT_SECRET="client-secret"
)

case "$mode" in
  serve)
    name="fairy-test-$$"
    trap 'docker rm -f "$name" >/dev/null 2>&1 || true' EXIT
    docker run -d --name "$name" -p 127.0.0.1::3000 "${env_args[@]}" "$image" >/dev/null
    port="$(docker port "$name" 3000/tcp | head -1 | cut -d: -f2)"
    for _ in $(seq 1 50); do
      curl -fsS "http://127.0.0.1:${port}/health/live" >/dev/null 2>&1 && break
      sleep 0.2
    done
    live="$(curl -fsS "http://127.0.0.1:${port}/health/live")"
    [[ "$live" == '{"status":"ok"}' ]] || { echo "health/live answered: $live" >&2; exit 1; }
    page="$(curl -fsS "http://127.0.0.1:${port}/")"
    grep -q '<div id="root"></div>' <<< "$page" || { echo "GET / did not return index.html" >&2; exit 1; }
    echo "Image serves /health/live and index.html."
    ;;
  contents)
    uid="$(docker run --rm --entrypoint id "$image" -u)"
    [[ "$uid" != "0" ]] || { echo "Image runs as root" >&2; exit 1; }
    for dev in vitest @playwright/test; do
      if docker run --rm --entrypoint test "$image" -e "node_modules/$dev"; then
        echo "Image contains dev dependency $dev" >&2
        exit 1
      fi
    done
    echo "Image runs as uid $uid and has no dev dependencies."
    ;;
  bad-config)
    set +e
    # A malformed issuer and no client secret: both named, neither value printed.
    output="$(docker run --rm -e DATABASE_URL="postgres://fairy_app:x@127.0.0.1:1/none" \
      -e PUBLIC_URL="https://fairy.example" -e GOOGLE_ISSUER="nao-e-url-xyz" \
      -e GOOGLE_CLIENT_ID="client-id-xyz" "$image" 2>&1)"
    status=$?
    set -e
    [[ $status -ne 0 ]] || { echo "App started with a malformed GOOGLE_ISSUER" >&2; exit 1; }
    for name in GOOGLE_ISSUER GOOGLE_CLIENT_SECRET; do
      grep -q "$name" <<< "$output" || { echo "Error does not name $name: $output" >&2; exit 1; }
    done
    for value in nao-e-url-xyz client-id-xyz; do
      if grep -q "$value" <<< "$output"; then
        echo "Error prints a value: $value" >&2
        exit 1
      fi
    done
    echo "App exits $status naming GOOGLE_ISSUER and GOOGLE_CLIENT_SECRET without their values."
    ;;
  *)
    echo "unknown mode: $mode" >&2
    exit 2
    ;;
esac
