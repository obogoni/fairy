# Terraform

Everything Fairy has on Cloudflare and Locaweb Cloud, managed from here ([conventions](../../docs/conventions/cloudflare.md), [ADR 0011](../../docs/adr/0011-terraform-for-cloudflare.md)). State is in the private R2 bucket `fairy-terraform-state`.

CI will run `plan` on PRs and `apply` on merge. Until then, and for debugging, it runs from the owner's laptop.

## What it manages so far

| File | What |
|---|---|
| `cloudflare.tf` | The Tunnel, its routes, and the DNS records for `fairy.obogoni.dev` and `fairy-ssh.obogoni.dev` |
| `access.tf` | Access in front of `fairy-ssh.obogoni.dev`: the owner's login, and CI's service token |
| `rules.tf` | The cache, rate-limiting and configuration rules, and the zone-wide settings |
| `vm.tf` | The Locaweb VM and its private network; first boot runs [`../cloud-init.yaml`](../cloud-init.yaml) |
| `outputs.tf` | The Tunnel ID and token, and CI's Access credentials (secrets are marked sensitive) |


## One-time setup

1. Install Terraform 1.10 or later.
2. In Cloudflare, **R2 → Create bucket** `fairy-terraform-state`. Then **R2 → Manage API tokens → Create**, with **Object Read & Write** on that bucket only. Keep the Access Key ID and Secret Access Key it shows once.
3. In Cloudflare, **Manage Account → Account API Tokens → Create Token → Custom token**, with an account policy and an `obogoni.dev` zone policy:
   - Account › Cloudflare One Connector: cloudflared › Edit
   - Account › Access: Apps and Policies › Edit
   - Account › Access: Service Tokens › Edit
   - Zone › Zone › Read
   - Zone › DNS › Edit
   - Zone › Zone Settings › Edit
   - Zone › Cache Settings › Edit
   - Zone › Zone WAF › Edit
   - Zone › Config Rules › Edit

   More permissions get added as more resources land here.
4. Turn on Zero Trust once: **Zero Trust** in the dashboard, pick a team name, and choose the Free plan. Access needs it.
5. In the Locaweb Cloud panel, generate an API key and secret key from your profile.
6. Have an SSH key pair (`ssh-keygen -t ed25519`). Its public half is the deploy user's key on the VM.
7. Put the values in `ops/terraform/.env` (gitignored):

   ```sh
   export CLOUDFLARE_API_TOKEN=...
   export AWS_ENDPOINT_URL_S3=https://<account id>.r2.cloudflarestorage.com
   export AWS_ACCESS_KEY_ID=...       # R2 Access Key ID
   export AWS_SECRET_ACCESS_KEY=...   # R2 Secret Access Key
   export TF_VAR_owner_email=...      # your login for Access; personal, so never in a file in the repo
   export CLOUDSTACK_API_KEY=...      # Locaweb Cloud
   export CLOUDSTACK_SECRET_KEY=...
   export TF_VAR_deploy_ssh_public_key="$(cat ~/.ssh/id_ed25519.pub)"
   ```

## Running it

```sh
cd ops/terraform
source .env
terraform init     # downloads the provider, connects to the R2 state
terraform plan     # what would change; changes nothing
terraform apply    # shows the plan again, asks, then calls Cloudflare's API
```

Things worth looking at the first time:
- `terraform state list` and `terraform state show <address>`: what Terraform remembers about each resource.
- The `production/terraform.tfstate` object in the R2 bucket: the same thing, as JSON. Notice the Tunnel token in it.
- Run `terraform plan` again right after `apply`: it should say "No changes".
