#!/usr/bin/env bash
# Proves `pnpm worktree` (docs/conventions/worktrees.md) in a fresh clone of HEAD, against the
# compose Postgres and mock issuer. Its worktrees and databases are named proof-*, and the clone
# and everything it made are removed at the end.
# Usage: scripts/test-worktree.sh add | dev | e2e | remove | refuse | rollback | rollback-migrate
#        | rollback-existing | add-remote | remove-offline | remove-no-env | add-concurrent
#        | lock-dropped
set -euo pipefail
scenario="${1:?usage: scripts/test-worktree.sh <scenario>, see the header}"
repo="$(git rev-parse --show-toplevel)"
work="$(mktemp -d)"
clone="$work/fairy"
pids=()

sql() {
  docker compose --project-directory "$repo" -p fairy exec -T db \
    psql -U postgres -d postgres -Atc "$1"
}

cleanup() {
  for pid in "${pids[@]}"; do kill -- "-$pid" 2>/dev/null || true; done
  if [[ -d "$clone" ]]; then
    git -C "$clone" worktree list --porcelain | sed -n 's/^worktree //p' | { grep -v "^$clone\$" || true; } |
      while read -r path; do git -C "$clone" worktree remove --force "$path" || true; done
  fi
  for db in $(sql "select datname from pg_database where datname like 'fairy\_wt\_proof\_%' or datname like 'fairy\_e2e\_wt\_proof\_%'"); do
    sql "drop database if exists $db with (force)" >/dev/null
  done
  rm -rf "$work"
}
trap cleanup EXIT

die() {
  echo "FAIL: $*" >&2
  exit 1
}

busy() { (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null; }

wait_for() {
  for _ in $(seq 1 180); do
    curl -fsS "$1" >/dev/null 2>&1 && return 0
    sleep 1
  done
  return 1
}

docker compose --project-directory "$repo" -p fairy up -d --wait db oidc >/dev/null
git clone --quiet "$repo" "$clone"
cd "$clone"
# New worktrees branch from main: make it HEAD, so they carry the code under test.
git checkout -q -B main
cp .env.example .env
pnpm install --frozen-lockfile --silent

wt() { pnpm -s worktree "$@"; }
migrations="$(find db/migrations -name '*.sql' | wc -l)"

case "$scenario" in
  add)
    wt add proof/c6
    dir="$work/fairy-proof-c6"
    [[ -d "$dir/node_modules" ]] || die "no node_modules in $dir"
    [[ "$(git -C "$dir" branch --show-current)" == proof/c6 ]] || die "wrong branch"
    grep -qx 'WORKTREE_SLOT=1' "$dir/.env" || die "slot is not 1"
    grep -qx 'PORT=3001' "$dir/.env" || die "PORT is not 3001"
    grep -qx 'VITE_PORT=5174' "$dir/.env" || die "VITE_PORT is not 5174"
    applied="$(docker compose --project-directory "$repo" -p fairy exec -T db \
      psql -U postgres -d fairy_wt_proof_c6 -Atc 'select count(*) from schema_migrations')"
    [[ "$applied" == "$migrations" ]] || die "$applied of $migrations migrations applied"
    echo "add: worktree on slot 1 with $applied migrations"
    ;;

  dev)
    for port in 3000 3001 5173 5174; do
      if busy "$port"; then die "port $port is busy; stop what runs there first"; fi
    done
    wt add proof/c7
    dir="$work/fairy-proof-c7"
    (cd "$dir" && setsid pnpm dev >"$work/dev-wt.log" 2>&1) &
    pids+=($!)
    wait_for http://localhost:5174/health/live || { cat "$work/dev-wt.log" >&2; die "worktree dev not up on 5174"; }
    busy 3000 && die "something answers on 3000, so 5174 may not be proxying to 3001"
    (setsid pnpm dev >"$work/dev-main.log" 2>&1) &
    pids+=($!)
    wait_for http://localhost:5173/health/live || { cat "$work/dev-main.log" >&2; die "main dev not up on 5173"; }
    curl -fsS http://localhost:5174/health/live >/dev/null || die "worktree dev stopped answering"
    echo "dev: worktree on 5174 and main on 5173 both answer"
    ;;

  e2e)
    for port in 3100 3101; do
      if busy "$port"; then die "port $port is busy; stop what runs there first"; fi
    done
    wt add proof/c8
    dir="$work/fairy-proof-c8"
    pnpm -s build >/dev/null
    (cd "$dir" && pnpm -s build >/dev/null)
    pnpm e2e --project phone >"$work/e2e-main.log" 2>&1 &
    main_pid=$!
    (cd "$dir" && pnpm e2e --project phone >"$work/e2e-wt.log" 2>&1) &
    wt_pid=$!
    main_status=0 wt_status=0
    wait "$main_pid" || main_status=$?
    wait "$wt_pid" || wt_status=$?
    tail -5 "$work/e2e-main.log"
    tail -5 "$work/e2e-wt.log"
    [[ $main_status == 0 && $wt_status == 0 ]] || {
      cat "$work/e2e-main.log" "$work/e2e-wt.log" >&2
      die "e2e main exited $main_status, worktree $wt_status"
    }
    echo "e2e: both runs passed at the same time"
    ;;

  remove)
    wt add proof/c9
    sql 'create database fairy_e2e_wt_proof_c9' >/dev/null
    wt remove proof/c9
    [[ ! -e "$work/fairy-proof-c9" ]] || die "directory still there"
    [[ -z "$(sql "select 1 from pg_database where datname in ('fairy_wt_proof_c9', 'fairy_e2e_wt_proof_c9')")" ]] ||
      die "a database is still there"
    git show-ref --verify --quiet refs/heads/proof/c9 || die "branch proof/c9 was deleted"
    wt add proof/c9b
    grep -qx 'WORKTREE_SLOT=1' "$work/fairy-proof-c9b/.env" || die "slot 1 was not freed"
    echo "remove: directory and databases gone, branch kept, slot 1 free"
    ;;

  refuse)
    wt add proof/c10
    dir="$work/fairy-proof-c10"
    cp "$dir/.env" "$work/env.before"
    status=0
    wt add proof/c10 || status=$?
    [[ $status == 1 ]] || die "second add exited $status, not 1"
    cmp -s "$dir/.env" "$work/env.before" || die ".env changed"
    echo 'changed' >>"$dir/AGENTS.md"
    status=0
    wt remove proof/c10 || status=$?
    [[ $status == 1 ]] || die "remove of a changed worktree exited $status, not 1"
    [[ -d "$dir" ]] || die "directory was removed"
    [[ -n "$(sql "select 1 from pg_database where datname = 'fairy_wt_proof_c10'")" ]] || die "database was dropped"
    status=0
    wt list || status=$?
    [[ $status == 2 ]] || die "unknown subcommand exited $status, not 2"
    echo "refuse: nothing changed"
    ;;

  rollback | rollback-migrate)
    if [[ "$scenario" == rollback ]]; then
      branch=proof/c11
      sed -i 's/localhost:5432/localhost:1/g' .env
    else
      # A migration that fails, committed where the worktree branches from.
      branch=proof/c14
      printf -- '-- migrate:up\nselect no_such_function();\n\n-- migrate:down\n' \
        >db/migrations/99999999999999_proof_fails.sql
      git add db/migrations && git -c user.name=proof -c user.email=proof@example.invalid commit -qm 'failing migration'
    fi
    slug="${branch//\//-}"
    status=0
    wt add "$branch" || status=$?
    [[ $status == 1 ]] || die "add exited $status, not 1"
    [[ ! -e "$work/fairy-$slug" ]] || die "directory left behind"
    ! git show-ref --verify --quiet "refs/heads/$branch" || die "branch left behind"
    [[ "$(git worktree list --porcelain | grep -c '^worktree ')" == 1 ]] || die "worktree still registered"
    [[ -z "$(sql "select 1 from pg_database where datname = 'fairy_wt_${slug//-/_}'")" ]] || die "database left behind"
    echo "$scenario: nothing left behind"
    ;;

  remove-offline)
    wt add proof/c15
    dir="$work/fairy-proof-c15"
    cp "$dir/.env" "$work/env.saved"
    sed -i 's/localhost:5432/localhost:1/g' "$dir/.env"
    status=0
    wt remove proof/c15 || status=$?
    [[ $status == 1 ]] || die "remove with Postgres down exited $status, not 1"
    [[ -d "$dir" ]] || die "directory was removed though its database could not be dropped"
    [[ -n "$(sql "select 1 from pg_database where datname = 'fairy_wt_proof_c15'")" ]] || die "database is gone"
    cp "$work/env.saved" "$dir/.env"
    wt remove proof/c15
    [[ ! -e "$dir" ]] || die "second remove left the directory"
    [[ -z "$(sql "select 1 from pg_database where datname = 'fairy_wt_proof_c15'")" ]] || die "second remove left the database"
    echo "remove-offline: kept everything, then removed it once Postgres answered"
    ;;

  rollback-existing)
    printf -- '-- migrate:up\nselect no_such_function();\n\n-- migrate:down\n' \
      >db/migrations/99999999999999_proof_fails.sql
    git add db/migrations && git -c user.name=proof -c user.email=proof@example.invalid commit -qm 'failing migration'
    git branch proof/c16
    before="$(git rev-parse proof/c16)"
    status=0
    wt add proof/c16 || status=$?
    [[ $status == 1 ]] || die "add exited $status, not 1"
    [[ ! -e "$work/fairy-proof-c16" ]] || die "directory left behind"
    [[ "$(git rev-parse proof/c16 2>/dev/null)" == "$before" ]] || die "branch proof/c16 was deleted or moved"
    echo "rollback-existing: the branch that existed before is kept"
    ;;

  add-remote)
    # A branch only on origin, as after someone else pushed it.
    # Its commit is not main's, so a branch made from main would be told apart.
    remote="$(git -c user.name=proof -c user.email=proof@example.invalid commit-tree -p HEAD -m 'only on origin' 'HEAD^{tree}')"
    git update-ref refs/remotes/origin/proof/c17 "$remote"
    wt add proof/c17
    dir="$work/fairy-proof-c17"
    [[ "$(git -C "$dir" branch --show-current)" == proof/c17 ]] || die "wrong branch"
    [[ "$(git rev-parse --abbrev-ref proof/c17@{upstream})" == origin/proof/c17 ]] || die "does not track origin/proof/c17"
    [[ "$(git -C "$dir" rev-parse HEAD)" == "$remote" ]] || die "not at origin/proof/c17's commit"
    [[ "$remote" != "$(git rev-parse main)" ]] || die "origin/proof/c17 is main's commit"
    echo "add-remote: proof/c17 tracks origin/proof/c17"
    ;;

  remove-no-env)
    wt add proof/c18
    rm "$work/fairy-proof-c18/.env"
    wt remove proof/c18
    [[ ! -e "$work/fairy-proof-c18" ]] || die "directory still there"
    [[ -z "$(sql "select 1 from pg_database where datname = 'fairy_wt_proof_c18'")" ]] || die "database still there"
    echo "remove-no-env: dropped with the main checkout's credentials"
    ;;

  add-concurrent)
    # Without a lock both read the slots before either writes its .env, and both get slot 1.
    wt add proof/c21a >"$work/add-a.log" 2>&1 &
    a_pid=$!
    wt add proof/c21b >"$work/add-b.log" 2>&1 &
    b_pid=$!
    a_status=0 b_status=0
    wait "$a_pid" || a_status=$?
    wait "$b_pid" || b_status=$?
    [[ $a_status == 0 && $b_status == 0 ]] || {
      cat "$work/add-a.log" "$work/add-b.log" >&2
      die "add exited $a_status and $b_status"
    }
    slots="$(sed -n 's/^WORKTREE_SLOT=//p' "$work/fairy-proof-c21a/.env" "$work/fairy-proof-c21b/.env" | sort | tr '\n' ' ')"
    [[ "$slots" == "1 2 " ]] || die "slots are '$slots', not '1 2 '"
    ports="$(sed -n 's/^PORT=//p' "$work/fairy-proof-c21a/.env" "$work/fairy-proof-c21b/.env" | sort -u | wc -l)"
    [[ $ports == 2 ]] || die "both worktrees have the same PORT"
    grep -qh 'Waiting for another pnpm worktree add' "$work/add-a.log" "$work/add-b.log" ||
      die "neither add waited for the other"
    echo "add-concurrent: slots 1 and 2"
    ;;

  lock-dropped)
    # Postgres drops the lock's idle connection while `add` runs `pnpm install`.
    wt add proof/c22 >"$work/add.log" 2>&1 &
    add_pid=$!
    killed=""
    for _ in $(seq 1 120); do
      killed="$(sql "select pg_terminate_backend(pid) from pg_stat_activity where query like '%pg_try_advisory_lock(hashtext(''fairy pnpm worktree add''))%' and pid <> pg_backend_pid()")"
      [[ "$killed" == t ]] && break
      sleep 0.5
    done
    [[ "$killed" == t ]] || die "never saw the lock connection"
    status=0
    wait "$add_pid" || status=$?
    cat "$work/add.log"
    [[ $status == 0 ]] || die "add exited $status after losing its lock connection"
    grep -q 'Lost a Postgres connection' "$work/add.log" || die "the lost connection was not reported"
    [[ -n "$(sql "select 1 from pg_database where datname = 'fairy_wt_proof_c22'")" ]] || die "no database"
    echo "lock-dropped: add carried on and finished"
    ;;

  *)
    die "unknown scenario $scenario"
    ;;
esac
