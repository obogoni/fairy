# Cloudflare Access in front of fairy-ssh.obogoni.dev: nothing reaches the
# VM's SSH port without passing one of these two policies first.

variable "owner_email" {
  description = "The owner's login for Access. Personal, so it comes from TF_VAR_owner_email, never this repo."
  type        = string
  sensitive   = true
}

# CI's identity for the deploy, provision and rollback workflows.
resource "cloudflare_zero_trust_access_service_token" "ci" {
  account_id = local.account_id
  name       = "fairy-ci"
  duration   = "8760h" # one year; rotate by bumping client_secret_version
}

resource "cloudflare_zero_trust_access_policy" "owner" {
  account_id       = local.account_id
  name             = "Fairy owner"
  decision         = "allow"
  session_duration = "8h"
  include = [
    { email = { email = var.owner_email } },
  ]
}

# "non_identity": a service token has no user behind it, so it skips the login page.
resource "cloudflare_zero_trust_access_policy" "ci" {
  account_id = local.account_id
  name       = "Fairy CI"
  decision   = "non_identity"
  include = [
    { service_token = { token_id = cloudflare_zero_trust_access_service_token.ci.id } },
  ]
}

resource "cloudflare_zero_trust_access_application" "ssh" {
  account_id           = local.account_id
  name                 = "Fairy SSH"
  type                 = "self_hosted"
  domain               = local.ssh_host
  session_duration     = "8h"
  app_launcher_visible = false

  policies = [
    { id = cloudflare_zero_trust_access_policy.owner.id, precedence = 1 },
    { id = cloudflare_zero_trust_access_policy.ci.id, precedence = 2 },
  ]
}
