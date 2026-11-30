# 0015. Terraform creates the VM and hands it the Tunnel token

- **Status:** Accepted
- **Date:** 2026-11-30
- **Decided by:** obogoni (project owner), in spike #20
- **Builds on:** D9, ADR 0009, ADR 0011 (supersedes its bootstrapping order), ADR 0010

## Context

ADR 0011 had the owner create the Tunnel with Terraform, then paste its token into cloud-init while creating the VM in Locaweb's panel. ADR 0009 had Ansible run from a manual workflow. Both left steps typed once by hand, which D9's "rebuilt from the repository" doesn't allow.

Locaweb Cloud runs Apache CloudStack, and the community `cloudstack/cloudstack` Terraform provider (0.7) works with the panel's API keys. Spike #20 confirmed that it finds zone `ZP01`, the `micro` offering and the `Ubuntu Server 24.04` featured template by name, and that it creates, replaces and destroys the VM and its network.

## Decision

- **Terraform manages the VM too:** a private network (`Default Guest Network`, `10.10.0.0/24`) and the `micro` instance, in the same state as Cloudflare (`ops/terraform/vm.tf`).
- **Terraform passes the Tunnel token straight into cloud-init** as `user_data`, along with the owner's and CI's SSH public keys. Nobody copies the token.
- **cloud-init is read only at creation.** `user_data` is in `ignore_changes`, so a change to `ops/cloud-init.yaml` never replaces a running VM; it takes effect on the next rebuild.
- **Rebuild:** `terraform apply -replace=cloudstack_instance.fairy`, pin the new VM's SSH host key in `ops/ssh/known_hosts` (a PR), and merging it runs `provision` and then `deploy`.
- **Ansible runs on every push to `main` that touches `ops/ansible/` or `ops/ssh/`**, not only by hand as ADR 0009 said. A role change that's merged reaches the VM.
- Terraform itself still runs from the owner's laptop. ADR 0011's "a PR shows the plan, merging applies it" isn't built yet.

## Alternatives considered

- **Create the VM in the panel (ADR 0011).** No community provider to depend on, but the token is pasted by hand and a rebuild depends on someone repeating panel steps.
- **Locaweb's [tf-cloud-starter-kit](https://github.com/locaweb/tf-cloud-starter-kit) as is.** It uses the same provider, but its cloud-init enables root password login and opens port 22.

## Consequences

- A rebuild takes about 10 minutes of machine time: 59 s for Terraform, about 1 minute until the Tunnel reconnects, about 4 minutes for `provision` on an empty VM, then `deploy`. It ran once in #20.
- The one manual step left is the new host key, which needs a PR because `main` is protected. It can be read with CI's service token, so it doesn't need the owner's browser.
- The community provider is pinned (`~> 0.7`). If it stops working with Locaweb's API, the fallback is ADR 0011's panel steps.
- The Locaweb API keys live only on the owner's laptop until Terraform runs from CI.
- The VM gets no public address, and Terraform creates no inbound rules for it. It connects out through CloudStack's virtual router, and only the Tunnel should bring traffic in (a probe of the router's public address is still open in #20).
