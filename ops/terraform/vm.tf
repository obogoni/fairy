# The Locaweb VM (docs/conventions/server.md). It holds no data (D9): rebuilding
# it is `terraform apply -replace=cloudstack_instance.fairy`, then the
# provision and deploy workflows.

variable "deploy_ssh_public_key" {
  description = "The owner's SSH public key for the deploy user. From TF_VAR_deploy_ssh_public_key."
  type        = string
}

locals {
  locaweb_zone = "ZP01"
}

data "cloudstack_template" "ubuntu" {
  template_filter = "featured"

  filter {
    name  = "name"
    value = "Ubuntu Server 24\\.04"
  }
}

# A private network behind CloudStack's virtual router. The VM gets no public
# address: the router lets it connect out (cloudflared, apt, GHCR), and nothing
# comes in, because there are no port forwarding or firewall rules here.
resource "cloudstack_network" "fairy" {
  name             = "fairy"
  display_text     = "Fairy production"
  cidr             = "10.10.0.0/24"
  network_offering = "Default Guest Network"
  zone             = local.locaweb_zone
}

resource "cloudstack_instance" "fairy" {
  name             = "fairy-production"
  service_offering = "micro"
  template         = data.cloudstack_template.ubuntu.id
  zone             = local.locaweb_zone
  network_id       = cloudstack_network.fairy.id
  expunge          = true

  user_data = base64encode(templatefile("${path.module}/../cloud-init.yaml", {
    deploy_ssh_public_key = trimspace(var.deploy_ssh_public_key)
    ci_ssh_public_key     = trimspace(file("${path.module}/../ssh/fairy-ci.pub"))
    tunnel_token          = data.cloudflare_zero_trust_tunnel_cloudflared_token.fairy.token
  }))

  lifecycle {
    # cloud-init runs only on first boot, so a change to it means nothing to a
    # running VM. It takes effect on the next rebuild (-replace).
    ignore_changes = [user_data]
  }
}
