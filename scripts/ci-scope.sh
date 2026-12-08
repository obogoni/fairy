#!/usr/bin/env bash
# Decides whether a pull request is docs-only, so CI can skip the gates docs cannot break
# (ADR 0019, tests-and-ci.md). Docs-only: every file the branch changes against the base is a
# `*.md` file anywhere, or is under `docs/`, `.design/` or `.specs/`, none of which the image or
# the build reads (.dockerignore). A rename counts both its old and its new path. No changed file
# is not docs-only: when in doubt, every gate runs.
# Prints `docs-only=true` or `docs-only=false`, and appends it to $GITHUB_OUTPUT when CI sets it.
# Usage: scripts/ci-scope.sh <base-ref>   (CI passes origin/<base branch>)
set -euo pipefail
base="${1:?usage: $0 <base-ref>}"

# Read the diff first: a bad base ref must fail the step, not read as an empty diff.
changed="$(git -c core.quotePath=false diff --name-only --no-renames "${base}...HEAD")"

docs_only=false
not_docs=""
count=0
while IFS= read -r path; do
  [[ -z "$path" ]] && continue
  count=$((count + 1))
  case "$path" in
    *.md | docs/* | .design/* | .specs/*) ;;
    *) not_docs+="  ${path}"$'\n' ;;
  esac
done <<<"$changed"

if ((count > 0)) && [[ -z "$not_docs" ]]; then
  docs_only=true
  echo "All ${count} changed files are docs: build, integration tests, schema sync and end to end are skipped." >&2
elif ((count == 0)); then
  echo "No changed files against ${base}: every gate runs." >&2
else
  echo "Files outside the docs, so every gate runs:" >&2
  printf '%s' "$not_docs" >&2
fi

echo "docs-only=${docs_only}"
if [[ -n "${GITHUB_OUTPUT:-}" ]]; then
  echo "docs-only=${docs_only}" >>"$GITHUB_OUTPUT"
fi
