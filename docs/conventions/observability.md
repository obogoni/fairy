# Observability

Why: [ADR 0008](../adr/0008-grafana-cloud-for-observability.md).

## Shape

```
Nest app --OTLP, Docker bridge--> Grafana Alloy --> Grafana Cloud, Brazil region
journald  ------------------> Alloy
VM CPU, memory, disk -------> Alloy
```

- The app uses only the OpenTelemetry metrics SDK and pushes to Alloy every 60 s, and on shutdown. No `/metrics` endpoint, no auto-instrumentation.
- From inside its container, the app reaches Alloy at `host.docker.internal:4318`, Docker's bridge address. Alloy listens there and `ufw` lets in only the bridge's subnet. Without `OTEL_EXPORTER_OTLP_ENDPOINT` (local, test), the app records nothing.
- Alloy, a systemd service, is the only process that talks to Grafana Cloud. Its token has write scopes only.

## Metrics

- HTTP metrics follow OpenTelemetry semantic conventions: `http.server.request.duration` by method, **route pattern** and status.
- Fairy's own metrics start with `fairy.`, for example `fairy.appointment.save.duration`.
- Attributes take bounded, known values only: route pattern, method, status, outcome, color. **Never an id and never a value someone typed** (series count and D4). Per-tenant questions are answered from logs.

## Grafana Cloud

- **Made by hand in the console** in #20: the stack, the access policy and its token. #22 brings them under Terraform.
- One stack in `sa-east-1`, chosen at signup and never changed (ADR 0008). The Prometheus and OTLP endpoints name the region, while the Loki host (`logs-prod-…`) doesn't: it resolves to an AWS São Paulo address.
- One access policy token, meant to have `metrics:write` and `logs:write` only. Check scopes with real requests: a write that should be refused must get 401 or 403. A token made by the setup wizard has more: **the current token still accepts traces**, until `traces:write` is removed from its policy (#20).
- In the OpenTelemetry setup wizard, skip "Auto discover and instrument" and the auto-instrumentation snippet: they turn on traces, which record URLs and SQL. "Minimal setup" only shows the endpoint.

## Alloy

- From Grafana's apt repo, with usage reporting off (`--disable-reporting`). The token is in a `root:alloy 0640` file, read with `local.file`, never in the config or on a command line.
- Logs: all of journald. `service` is the syslog identifier, a bounded set (`caddy`, `sudo`, `kernel`…). The app's lines carry Docker's tag `fairy-blue` or `fairy-green`, which Alloy turns into `service="fairy"` and `color`. pino's numeric levels are mapped to journald's names, so `level` means the same for every service.
- Metrics: eight node collectors (CPU, load, memory, pressure, filesystem, disks, network, uname) and `cloudflared`'s, every 60 s: about 200 series, against the free tier's 10,000.
- App metrics: an OTLP receiver for metrics only. Logs or traces sent to it go nowhere.

## Logs

- Loki labels: `service`, `env`, `color`, `level`. Everything else stays in the JSON body.

## Traces

Off. Turning them on needs an attribute allowlist and the canary test (logging.md) extended to spans, because auto-instrumentation records URLs and SQL.

## Dashboards and alerts

- Built in Grafana, then exported as JSON into `ops/grafana/`.
- Health checks and alerts never query the database on a schedule (server.md).
- Grafana Cloud's knowledge graph (formerly Asserts), part of every stack, copies HTTP metrics into series with `asserts_*` labels. Queries on Fairy's metrics filter them out with `asserts_env=""`, or a `sum` counts each request twice.
