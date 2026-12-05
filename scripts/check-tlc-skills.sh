#!/usr/bin/env bash
# Fails when an installed Tech Leads Club skill differs from the catalog at the given commit
# (ADR 0016: TLC skills are installed unedited; Fairy's differences live in the fairy skill).
# Usage: scripts/check-tlc-skills.sh <full commit sha>
set -euo pipefail
commit="${1:?usage: scripts/check-tlc-skills.sh <commit>}"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
git -C "$tmp" init -q
git -C "$tmp" fetch -q --depth 1 https://github.com/tech-leads-club/agent-skills.git "$commit"
git -C "$tmp" checkout -q FETCH_HEAD
catalog="$tmp/packages/skills-catalog/skills"
# installed name -> catalog folder
for pair in \
  "accessibility:(quality)/web-accessibility" \
  "react-best-practices:(quality)/react-best-practices" \
  "security-best-practices:(security)/security-best-practices" \
  "coupling-analysis:(architecture)/coupling-analysis"; do
  name="${pair%%:*}"
  diff -r -x .skill-meta.json "$catalog/${pair#*:}" ".claude/skills/$name"
  echo "$name identical to $commit"
done
