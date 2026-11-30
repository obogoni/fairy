# Server and deploys

Why: [ADR 0009](../adr/0009-docker-and-ansible-on-the-vm.md), [ADR 0010](../adr/0010-blue-green-deploys-pushed-from-ci.md), [ADR 0005](../adr/0005-expand-contract-migrations.md).

## The VM

A Locaweb Micro VM on Ubuntu LTS. It holds no data. Every service is a systemd unit that starts on boot and restarts on failure:

| Service | Listens on |
|---|---|
| `cloudflared` | nothing; connects out |
| `caddy`, switching between colors | `127.0.0.1:8080` |
| `fairy@blue`, `fairy@green`, Docker containers | `127.0.0.1:3001`, `127.0.0.1:3002` |
| `alloy` | `127.0.0.1` OTLP |

The VM has a 1 GB swap file.

## Provisioning

- `ops/cloud-init.yaml` creates the `deploy` user, installs Python and connects `cloudflared`. Nothing else.
- Everything else is Ansible in `ops/ansible/`, run over the Tunnel from the `provision` workflow. Roles: `base`, `docker`, `cloudflared`, `caddy`, `alloy`, `fairy`.
- The `provision` workflow runs `site.yml` on every push to `main` that changes `ops/ansible/` or `ops/ssh/`, and by hand (optionally `--check`) for a new VM.
- Playbooks are idempotent. The laptop may run them for debugging only.
- Ansible is pinned (`provision.yml`, `ops/ansible/requirements.yml`), and the laptop runs the same versions: another `ansible-core` writes some files differently, so two versions would keep rewriting them.
- Rebuild = new VM with cloud-init → `provision` → `deploy`. Rehearse it before go-live.

## Images

- One image holds server and client: multi-stage, Node LTS slim, non-root, production dependencies only.
- Tag with the git SHA, push to GHCR, keep the last 10.
- Containers use the `journald` log driver, a memory limit, and `--env-file /etc/fairy/app.env` (root, `0600`).
- **Publish ports on `127.0.0.1` only** (Docker bypasses `ufw`). The daemon's default bind address is `127.0.0.1` too, so a port published without an address stays local.
- Docker Engine comes from Docker's apt repo, set by the `docker` role, and is upgraded by `provision`, not by `unattended-upgrades`: an upgrade restarts the daemon and stops the app.

## Deploy

On merge to `main`, after every CI gate (`.github/workflows/deploy.yml`):

1. Build and push `:<sha>`.
2. `dbmate up` from CI as the owner role, then set `fairy_app`'s password from secrets.
3. SSH through the Tunnel with CI's key and the Access service token (`ops/ssh/`):
   1. `fairy-pull`: pull with the job's `GITHUB_TOKEN`, then log out.
   2. `fairy-deploy` does the rest: start the idle color, recording its image in `/etc/fairy/colors/<color>.image`.
   3. Wait for `/health/ready` on the color's own port, up to 90 s. If it never answers, stop it and put the color's previous record back.
   4. Switch Caddy: point `/etc/caddy/live.caddy` at `blue.caddy` or `green.caddy` (`ln -sfn`), then a graceful reload. The link is the live color; Ansible creates it once and never moves it.
   5. Stop the old color, keeping its image. Prune images neither color records.
4. Smoke check the public URL.

A failed step leaves the live color untouched.

**Rollback:** the manual `rollback` workflow runs `fairy-rollback`, which runs `fairy-deploy` with the image the idle color last ran. It never undoes migrations.

The scripts live in `/usr/local/sbin`, installed by the `fairy` role, and run the same by hand: `sudo fairy-rollback`.

## Health

- `/health/live` never touches the database. `/health/ready` runs `select 1`, and only the deploy calls it, on the color's own port. Caddy answers 404 to it, so it's not reachable from the internet.
- **Nothing hits the database on a schedule** (it would keep Neon awake, D3). Uptime checks use `/health/live`.
- Both return a status only.

## OS updates and access

- `unattended-upgrades` installs security updates daily, with reboots at 03:00 America/Sao_Paulo. The VM's clock is UTC, so that is set as 06:00 (Brazil has no daylight saving time). The live color is the `live.caddy` link on disk, so it comes back.
- New Ubuntu LTS or Node major versions arrive by rebuilding, never by upgrading in place. The release upgrade prompt is off.
- SSH is key only, with no root login, and reachable only through the Tunnel behind Cloudflare Access.
- `ufw` denies all inbound, plus Locaweb's firewall if the panel has one.
