# Cloudflare

Why: [ADR 0011](../adr/0011-terraform-for-cloudflare.md), [ADR 0013](../adr/0013-personal-domain-for-now.md), [ADR 0015](../adr/0015-terraform-creates-the-vm.md), D4, D9.

## Hostnames

The domain is the owner's `obogoni.dev`, registered at Cloudflare Registrar (free plan), and shared with the owner's other sites.

| Hostname | Goes to | Reachable by |
|---|---|---|
| `fairy.obogoni.dev` | Tunnel → Caddy `127.0.0.1:8080` | everyone, through the proxy |
| `fairy-ssh.obogoni.dev` | Tunnel → `ssh://127.0.0.1:22` | Cloudflare Access only |

- Hostnames are first-level only (the free certificate doesn't cover `x.fairy.obogoni.dev`).
- **Scope Fairy's configuration to its hostnames.** The zone also serves other sites: rules match `fairy.obogoni.dev` or `fairy-ssh.obogoni.dev` where Cloudflare allows it, and Terraform manages only Fairy's records and rules. The exception is rate limiting (below).

## Terraform

- Everything on Cloudflare is Terraform in `ops/terraform/`. Never change it in the dashboard. A debugging change goes back into Terraform the same day.
- **Not built yet:** a PR touching `ops/terraform/` should show `terraform plan`, and merging should run `terraform apply`, one run at a time. Until then Terraform runs from the owner's laptop (`ops/terraform/README.md`).
- State is in a private R2 bucket (it contains the Tunnel token), through Terraform's S3 backend: `region = "auto"`, `use_path_style`, the `skip_*` checks, and the endpoint from `AWS_ENDPOINT_URL_S3` (`versions.tf`). Native locking (`use_lockfile`, Terraform 1.10+) works on R2: `plan` and `apply` take and release the lock.
- Provider v5 names the Tunnel permission **Cloudflare One Connector: cloudflared** (the old *Argo Tunnel* still works).
- Terraform passes the Tunnel token straight into the VM's cloud-init (`user_data` in `vm.tf`). Nobody copies it, and it's never in the repo.
- Each zone ruleset (cache, rate limiting, configuration) is the zone's whole list for its phase, so Terraform owns every rule in it. Another site on the zone that needs one of these rules adds it to `ops/terraform/rules.tf`, never in the dashboard.

## Tunnel

- One remotely managed Tunnel. Its routes come from Terraform, and `cloudflared` runs with the token only, from `/etc/cloudflared/token` (root, `0600`).
- A Tunnel's configuration can't be destroyed on its own in Terraform: it goes with the Tunnel.
- A request for a hostname the Tunnel doesn't route gets a 404 from `cloudflared` itself. With no connector, Cloudflare answers 530; with a connector but nothing on `127.0.0.1:8080`, 502.

## Cache (D4)

- One cache rule, on `fairy.obogoni.dev` only: every path not under `/assets/` **bypasses the cache**.
- Browser cache TTL respects origin headers. The app's own `no-store` (framework.md) is an independent second guard.

## Client IP

- Read `CF-Connecting-IP`. Never `X-Forwarded-For` (clients can forge it).
- This holds only while the app is reachable only through the Tunnel.

## Access

- `fairy-ssh.obogoni.dev` has two policies: the owner's identity (8-hour sessions), and CI's service token (valid a year; rotate by bumping `client_secret_version` in `access.tf`).
- CI passes the service token to `cloudflared access ssh` through `TUNNEL_SERVICE_TOKEN_ID` and `TUNNEL_SERVICE_TOKEN_SECRET`, never as flags, so it isn't visible in the process list (`ops/ssh/setup-ci.sh`).
- **Zero Trust on the Free plan:** $0 for up to 50 seats. A seat is a person who logs in through Access, so Fairy uses one; a service token uses none. Signup asks for a payment method even on Free. Access logs are kept 24 hours, and exporting them needs a paid plan: review before go-live (#11).

## Zone settings

- Always Use HTTPS, minimum TLS 1.2, for the whole zone (`.dev` is HTTPS-only anyway). HSTS only after HTTPS is proven (it's hard to undo).
- The free WAF managed ruleset is on.
- The one free rate-limiting rule matches the path `/auth/*` on the whole zone (Free rules can't match a hostname). Other sites on the zone never use `/auth/`.
- Web Analytics is off, and so is anything that rewrites HTML or JS (email obfuscation, Rocket Loader, Automatic HTTPS Rewrites). A configuration rule on `fairy.obogoni.dev` turns them off, so the other sites keep their own settings.

## Free plan limits

From Cloudflare's docs, read 2026-12-01. The ones Fairy could hit first are the upload size and the read timeout.

| Limit | Free plan | Source |
|---|---|---|
| Request body (upload) | 100 MB | [Cache limits](https://developers.cloudflare.com/cache/concepts/default-cache-behavior/) |
| Proxy read timeout (origin starts answering) | 125 s, then 524; only Enterprise can raise it | [Connection limits](https://developers.cloudflare.com/fundamentals/reference/connection-limits/), [524](https://developers.cloudflare.com/support/troubleshooting/http-status-codes/cloudflare-5xx-errors/error-524/) |
| Proxy write timeout | 30 s, then 524 | Connection limits |
| Proxy idle timeout (to the origin; browser side is 400 s) | 900 s, then 520 | Connection limits |
| URL length | 16 KB | Connection limits |
| Request headers, response headers | 128 KB each | Connection limits |
| WebSockets | supported, with an unstated idle timeout: use a heartbeat | [WebSockets](https://developers.cloudflare.com/network/websockets/) |
| Tunnels per account; replicas per Tunnel | 1,000; 25 | [Account limits](https://developers.cloudflare.com/cloudflare-one/account-limits/) |
| Rate-limiting rules | 1 rule; matches path (not hostname); counts requests per IP over 10 s; blocks for 10 s | [Rate limiting rules](https://developers.cloudflare.com/waf/rate-limiting-rules/) |

- A file upload or report that takes longer than 125 s to answer fails at Cloudflare, whatever the app does. Long work goes in the background, with the request answering early.
- The rate-limiting rule's counters can lag a few seconds, so a burst can reach the app before it's blocked. Per-route limits belong in the app (ADR 0013).
