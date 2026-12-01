# Server and deploys

Why: [ADR 0009](../adr/0009-docker-and-ansible-on-the-vm.md), [ADR 0010](../adr/0010-blue-green-deploys-pushed-from-ci.md), [ADR 0005](../adr/0005-expand-contract-migrations.md), [ADR 0015](../adr/0015-terraform-creates-the-vm.md).

## The VM

A Locaweb Cloud `micro` VM (1 vCPU at 2.00 GHz, 960 MiB of RAM, 40 GB disk, KVM) in zone `ZP01`, on Ubuntu Server 24.04, created by Terraform (`ops/terraform/vm.tf`). It holds no data. Every service is a systemd unit that starts on boot and restarts on failure:

| Service | Listens on |
|---|---|
| `cloudflared` | nothing public; connects out. Metrics on `127.0.0.1:20241` |
| `caddy`, switching between colors | `127.0.0.1:8080`; admin API `127.0.0.1:2019` |
| `fairy@blue`, `fairy@green`, Docker containers | `127.0.0.1:3001`, `127.0.0.1:3002` |
| `alloy` | OTLP on Docker's bridge, `172.17.0.1:4318` (`ufw` lets in only the bridge's subnet); UI `127.0.0.1:12345` |

- **Network:** a private network (`10.10.0.0/24`) behind CloudStack's virtual router. The VM has no public address. It connects out through the router's source NAT address (Cloudflare, apt, GHCR, Docker Hub need no rules), and nothing comes in: there are no port forwarding, firewall or load balancer rules, and no static NAT. Probed in #20: TCP 22, 80, 443 and every port the VM uses got no answer from that address, and neither did ping.
- **Locaweb's settings:** HA is on, so Locaweb restarts the VM on another host if its host fails; every service and the live color come back on boot. Deletion protection is off on purpose: it would block `terraform apply -replace`, and the VM holds no data.
- **Where:** Locaweb Cloud has two zones in Brazil. Its site shows them as "São Paulo A" and "São Paulo B", so `ZP01` is very likely in São Paulo, but no Locaweb page maps `ZP01` to a city or data center.
- **Swap:** a 1 GB swap file, `vm.swappiness=10`.
- `base` removes services a VM doesn't use: `multipathd`, `udisksd`, `ModemManager` (about 55 MB).

### Cost

From [Locaweb Cloud's price page](https://www.locaweb.com.br/locaweb-cloud/precos/), read 2026-11-30:

| Item | Price |
|---|---|
| `micro` VM, disk and data transfer included | R$ 0,0298/hour, listed as R$ 20,00/month. That is 672 hours, the month a footnote on the page's Windows table uses; a whole month is about R$ 21,75 |
| Public IP | R$ 5,00/month |
| NAT Gateway | R$ 30,00/month |

The page's footnote says VMs need at least one NAT Gateway and one Public IP. Fairy never contracted either: the network's source NAT address came with the network CloudStack created, so whether it's billed as those products isn't certain. **Budget for the worst case, about R$ 56,75 a month,** until the first invoice confirms it, and whether taxes are included.

### Memory

Measured in #20, out of 960 MiB:

| Running | Used | Available |
|---|---|---|
| Fresh VM, `cloudflared` only | 326 MiB | 634 MiB |
| Everything, one color | ~470 MiB | ~490 MiB |
| Everything, two colors during a switch | 495 MiB | 465 MiB |

| Process | Memory |
|---|---|
| Docker daemon and `containerd` | ~78 MiB |
| Alloy | 47–54 MiB |
| A color, idle | ~50 MiB (~106 MiB while starting) |
| `cloudflared` | ~28 MiB |
| Caddy | ~10 MiB |

Each color's container is limited to 256 MB with no swap, and Node's heap to 192 MiB (`--max-old-space-size`): inside 256 MB, Node would size its heap at 262 MiB and be killed instead of collecting garbage.

## Provisioning

- `ops/cloud-init.yaml` creates the `deploy` user, installs Python and connects `cloudflared`. Nothing else.
- Everything else is Ansible in `ops/ansible/`, run over the Tunnel from the `provision` workflow. Roles: `base`, `docker`, `cloudflared`, `caddy`, `alloy`, `fairy`.
- The `provision` workflow runs `site.yml` on every push to `main` that changes `ops/ansible/` or `ops/ssh/`, and by hand (optionally `--check`) for a new VM.
- Playbooks are idempotent. The laptop may run them for debugging only.
- Ansible is pinned (`provision.yml`, `ops/ansible/requirements.yml`), and the laptop runs the same versions: another `ansible-core` writes some files differently, so two versions would keep rewriting them.

### Rebuild

Done once in #20, in about 10 minutes of machine time:

1. `terraform apply -replace=cloudstack_instance.fairy` from the laptop (59 s). Only the VM is replaced; the network, the Tunnel and DNS stay.
2. cloud-init on first boot: the `deploy` user with the owner's and CI's keys, `cloudflared` with the token Terraform passed in. The Tunnel is back about a minute later (the site goes from 530 to 502).
3. The new VM has a new SSH host key, and the workflows refuse to connect until `ops/ssh/known_hosts` has it. Read it through the Tunnel with CI's service token (`ops/ssh/README.md`) and open a PR.
4. Merging runs `provision` (about 4 minutes on an empty VM), then `deploy`, queued behind it.

Rehearse it again before go-live.

## Images

- One image holds server and client: multi-stage, Node LTS slim, non-root, production dependencies only.
- Tag with the git SHA, push to GHCR, keep the last 10.
- Containers use the `journald` log driver, a memory limit, and `--env-file /etc/fairy/app.env` (root, `0600`).
- **Publish ports on `127.0.0.1` only** (Docker bypasses `ufw`). The daemon's default bind address is `127.0.0.1` too, so a port published without an address stays local.
- Docker Engine comes from Docker's apt repo, set by the `docker` role. It's kept out of `unattended-upgrades`, because an upgrade restarts the daemon and stops the app. **Nothing upgrades it yet** (#27).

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
- The owner's Access session lasts 8 hours. After that, `ssh fairy` waits for a browser login, and a cancelled attempt leaves `~/.cloudflared/fairy-ssh.obogoni.dev-*-token.lock`, which makes the next one hang: delete it. CI's service token has no such session.
- `cloudflared` is upgraded by `unattended-upgrades`, but its package doesn't restart it. A systemd path unit watching `/usr/bin/cloudflared` does (`cloudflared` role). A restart takes about 31 s, during which the Tunnel is down.
- Caddy and Alloy, like Docker, come from their own apt repos and are kept out of `unattended-upgrades`, because an upgrade restarts them. The roles install them with `state: present`, so `provision` doesn't upgrade them either: **all three stay at the version the VM was built with until a rebuild** (#27).
- Ansible doesn't log module arguments to the VM's journal (`no_target_syslog`): the journal goes to Grafana Cloud.
- `ufw` denies all inbound, except the app containers' metrics to Alloy on Docker's bridge. In front of it, CloudStack's virtual router has no inbound rules and drops everything (probed in #20).
