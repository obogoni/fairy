#!/usr/bin/env bash
# Decides whether a pull request changes the assistant or its eval, so CI runs the assistant eval
# against Anthropic's API only then (assistant plan S4, AC 31). Changed: any file the branch
# changes against the base is under `src/server/features/assistant/` (the prompt, the tool, the
# model constant, the checks and the eval set), or is `src/shared/assistant.ts`,
# `src/shared/appointment.ts` (the lengths and phone rules the prompt and checks read),
# `src/shared/local-date.ts` (the calendar the prompt draws) or `scripts/eval-assistant.mts`. A rename counts both its old and its new path.
# Prints `assistant-changed=true` or `assistant-changed=false`, and appends it to $GITHUB_OUTPUT
# when CI sets it.
# Usage: scripts/assistant-eval-scope.sh <base-ref>   (CI passes origin/<base branch>)
set -euo pipefail
base="${1:?usage: $0 <base-ref>}"

# Read the diff first: a bad base ref must fail the step, not read as an empty diff.
changed="$(git -c core.quotePath=false diff --name-only --no-renames "${base}...HEAD")"

assistant_changed=false
while IFS= read -r path; do
  case "$path" in
    src/server/features/assistant/* | src/shared/assistant.ts | src/shared/appointment.ts | \
      src/shared/local-date.ts | scripts/eval-assistant.mts)
      assistant_changed=true
      echo "Changes the assistant: ${path}" >&2
      ;;
  esac
done <<<"$changed"

if [[ "$assistant_changed" == false ]]; then
  echo "Nothing the assistant eval measures changed against ${base}: the eval is skipped." >&2
fi

echo "assistant-changed=${assistant_changed}"
if [[ -n "${GITHUB_OUTPUT:-}" ]]; then
  echo "assistant-changed=${assistant_changed}" >>"$GITHUB_OUTPUT"
fi
