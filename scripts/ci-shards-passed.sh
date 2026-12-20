#!/usr/bin/env bash
# Decides a summary job's result from its shards' (ADR 0028, tests-and-ci.md). The summary holds
# the name the protect-main ruleset requires, so it passes only when every shard succeeded, or
# when the shards were skipped on purpose: a docs-only pull request (ADR 0019). A failed,
# cancelled or skipped-after-a-failure matrix fails it.
# Usage: scripts/ci-shards-passed.sh <needs.<shards>.result> <skip-allowed: true|false>
set -euo pipefail
result="${1:?usage: $0 <shards result> <skip-allowed>}"
skip_allowed="${2:?usage: $0 <shards result> <skip-allowed>}"

if [[ "$result" == success ]]; then
  echo "Every shard passed."
  exit 0
fi
if [[ "$result" == skipped && "$skip_allowed" == true ]]; then
  echo "The shards were skipped on a docs-only pull request."
  exit 0
fi
echo "The shards' result is '${result}', so this gate fails." >&2
exit 1
