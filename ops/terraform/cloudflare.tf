# Fairy's Cloudflare resources (docs/conventions/cloudflare.md).
# The zone is shared with the owner's other sites (ADR 0013), so everything
# here is scoped to Fairy's hostnames.

locals {
  zone_name = "obogoni.dev"
  app_host  = "fairy.${local.zone_name}"
  ssh_host  = "fairy-ssh.${local.zone_name}"
}

# Looked up, never managed: the zone existed before Fairy and serves other sites.
data "cloudflare_zone" "main" {
  filter = {
    name = local.zone_name
  }
}

locals {
  zone_id    = data.cloudflare_zone.main.id
  account_id = data.cloudflare_zone.main.account.id
}

# A remotely managed Tunnel: its routes live here, and cloudflared on the VM
# runs with the token only.
resource "cloudflare_zero_trust_tunnel_cloudflared" "fairy" {
  account_id = local.account_id
  name       = "fairy-production"
  config_src = "cloudflare"
}

data "cloudflare_zero_trust_tunnel_cloudflared_token" "fairy" {
  account_id = local.account_id
  tunnel_id  = cloudflare_zero_trust_tunnel_cloudflared.fairy.id
}

resource "cloudflare_zero_trust_tunnel_cloudflared_config" "fairy" {
  account_id = local.account_id
  tunnel_id  = cloudflare_zero_trust_tunnel_cloudflared.fairy.id

  config = {
    ingress = [
      {
        hostname = local.app_host
        service  = "http://127.0.0.1:8080" # Caddy, which switches colors
      },
      {
        # Protected by the Access application in access.tf.
        hostname = local.ssh_host
        service  = "ssh://127.0.0.1:22"
      },
      {
        service = "http_status:404"
      },
    ]
  }

  # Never route SSH before Access protects its hostname.
  depends_on = [cloudflare_zero_trust_access_application.ssh]
}

resource "cloudflare_dns_record" "app" {
  zone_id = local.zone_id
  name    = local.app_host
  type    = "CNAME"
  content = "${cloudflare_zero_trust_tunnel_cloudflared.fairy.id}.cfargotunnel.com"
  proxied = true
  ttl     = 1 # automatic; required, and ignored for proxied records
  comment = "Fairy: app through the Tunnel. Managed by Terraform (ops/terraform)."
}

resource "cloudflare_dns_record" "ssh" {
  zone_id = local.zone_id
  name    = local.ssh_host
  type    = "CNAME"
  content = "${cloudflare_zero_trust_tunnel_cloudflared.fairy.id}.cfargotunnel.com"
  proxied = true
  ttl     = 1
  comment = "Fairy: SSH through the Tunnel, behind Access. Managed by Terraform (ops/terraform)."
}
