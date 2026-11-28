output "tunnel_id" {
  value = cloudflare_zero_trust_tunnel_cloudflared.fairy.id
}

# Read it with: terraform output -raw tunnel_token
output "tunnel_token" {
  value     = data.cloudflare_zero_trust_tunnel_cloudflared_token.fairy.token
  sensitive = true
}

# CI's Access credentials, for the CF_ACCESS_CLIENT_ID and
# CF_ACCESS_CLIENT_SECRET GitHub secrets.
output "ci_access_client_id" {
  value = cloudflare_zero_trust_access_service_token.ci.client_id
}

output "ci_access_client_secret" {
  value     = cloudflare_zero_trust_access_service_token.ci.client_secret
  sensitive = true
}

output "vm_private_ip" {
  value = cloudstack_instance.fairy.ip_address
}
