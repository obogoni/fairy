# Cache, rate-limiting and configuration rules, and zone settings
# (docs/conventions/cloudflare.md).
#
# Each cloudflare_ruleset below is the zone's whole list for its phase, not
# just Fairy's rule. The zone had no rules when Fairy took them over, so these
# lists are managed only from here: another site on obogoni.dev that needs a
# rule in one of these phases adds it to this file.

# D4: nothing but static assets is ever cached, so patient data never sits in
# Cloudflare's cache. The app's own no-store header is a second, independent guard.
resource "cloudflare_ruleset" "cache" {
  zone_id = local.zone_id
  name    = "Cache rules"
  kind    = "zone"
  phase   = "http_request_cache_settings"

  rules = [
    {
      description = "Fairy: bypass the cache for everything outside /assets/"
      expression  = "(http.host eq \"${local.app_host}\" and not http.request.uri.path wildcard \"/assets/*\")"
      action      = "set_cache_settings"
      action_parameters = {
        cache       = false
        browser_ttl = { mode = "respect_origin" }
      }
    },
  ]
}

# The Free plan allows one rule, matching on the path only (no hostname), with a
# 10-second period and timeout, counted per IP. Other sites never use /auth/.
resource "cloudflare_ruleset" "rate_limit" {
  zone_id = local.zone_id
  name    = "Rate limiting rules"
  kind    = "zone"
  phase   = "http_ratelimit"

  rules = [
    {
      description = "Fairy: limit sign-in attempts per IP"
      expression  = "(http.request.uri.path wildcard \"/auth/*\")"
      action      = "block"
      ratelimit = {
        characteristics     = ["cf.colo.id", "ip.src"]
        period              = 10
        requests_per_period = 10
        mitigation_timeout  = 10
      }
    },
  ]
}

# Nothing on Cloudflare rewrites Fairy's HTML or JS, and no analytics script is
# injected. Scoped to Fairy's hostname, so other sites keep their own settings.
resource "cloudflare_ruleset" "config" {
  zone_id = local.zone_id
  name    = "Configuration rules"
  kind    = "zone"
  phase   = "http_config_settings"

  rules = [
    {
      description = "Fairy: no HTML or JS rewriting, no analytics"
      expression  = "(http.host eq \"${local.app_host}\")"
      action      = "set_config"
      action_parameters = {
        automatic_https_rewrites = false
        email_obfuscation        = false
        rocket_loader            = false
        disable_rum              = true
      }
    },
  ]
}

# Whole-zone settings: they apply to every site on obogoni.dev.
# .dev is HTTPS-only anyway (HSTS preload), so these change nothing for them.
resource "cloudflare_zone_setting" "always_use_https" {
  zone_id    = local.zone_id
  setting_id = "always_use_https"
  value      = "on"
}

resource "cloudflare_zone_setting" "min_tls_version" {
  zone_id    = local.zone_id
  setting_id = "min_tls_version"
  value      = "1.2"
}
