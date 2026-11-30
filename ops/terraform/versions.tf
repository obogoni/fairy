terraform {
  # 1.10 brings S3-native state locking (use_lockfile), used on R2 below.
  required_version = ">= 1.10"

  required_providers {
    cloudflare = {
      source  = "cloudflare/cloudflare"
      version = "~> 5.29"
    }
    # Community provider; Locaweb Cloud runs Apache CloudStack.
    cloudstack = {
      source  = "cloudstack/cloudstack"
      version = "~> 0.7"
    }
  }

  # State lives in the private R2 bucket (ADR 0011). R2 speaks the S3 API, so
  # Terraform's S3 backend works once the AWS-only checks are turned off.
  # The endpoint and credentials come from the environment, not this file:
  #   AWS_ENDPOINT_URL_S3   https://<account id>.r2.cloudflarestorage.com
  #   AWS_ACCESS_KEY_ID     the R2 token's access key  (TF_STATE_R2_ACCESS_KEY_ID)
  #   AWS_SECRET_ACCESS_KEY the R2 token's secret key  (TF_STATE_R2_SECRET_ACCESS_KEY)
  backend "s3" {
    bucket = "fairy-terraform-state"
    key    = "production/terraform.tfstate"
    region = "auto"

    use_lockfile                = true
    use_path_style              = true
    skip_credentials_validation = true
    skip_region_validation      = true
    skip_requesting_account_id  = true
    skip_metadata_api_check     = true
    skip_s3_checksum            = true
  }
}

# Reads CLOUDFLARE_API_TOKEN from the environment.
provider "cloudflare" {}

# Reads CLOUDSTACK_API_KEY and CLOUDSTACK_SECRET_KEY from the environment.
provider "cloudstack" {
  api_url = "https://painel-cloud.locaweb.com.br/client/api"
}
