#!/usr/bin/env bash
# Sets up `ssh fairy` on a GitHub runner, the way the owner's laptop has it, but
# with CI's key and Access's service token instead of a browser login
# (ops/ssh/README.md). Used by the deploy, rollback and provision workflows.
#
# Needs DEPLOY_SSH_KEY. The ssh steps after it need TUNNEL_SERVICE_TOKEN_ID and
# TUNNEL_SERVICE_TOKEN_SECRET, which cloudflared reads from the environment, so
# the token is never on a command line.
set -euo pipefail

: "${DEPLOY_SSH_KEY:?DEPLOY_SSH_KEY is not set}"
here=$(cd "$(dirname "$0")" && pwd)

# cloudflared from Cloudflare's apt repo, as on the VM.
if ! command -v cloudflared >/dev/null; then
  sudo mkdir -p --mode=0755 /usr/share/keyrings
  curl -fsSL https://pkg.cloudflare.com/cloudflare-main.gpg |
    sudo tee /usr/share/keyrings/cloudflare-main.gpg >/dev/null
  echo 'deb [signed-by=/usr/share/keyrings/cloudflare-main.gpg] https://pkg.cloudflare.com/cloudflared any main' |
    sudo tee /etc/apt/sources.list.d/cloudflared.list >/dev/null
  sudo apt-get update -qq
  sudo apt-get install -y -qq cloudflared >/dev/null
fi

install -d -m 0700 ~/.ssh
(umask 077 && printf '%s\n' "$DEPLOY_SSH_KEY" >~/.ssh/fairy-ci)

cat >>~/.ssh/config <<EOF
Host fairy
  HostName fairy-ssh.obogoni.dev
  User deploy
  IdentityFile ~/.ssh/fairy-ci
  IdentitiesOnly yes
  BatchMode yes
  # The VM's host key is pinned in the repo: no trust on first use.
  UserKnownHostsFile $here/known_hosts
  StrictHostKeyChecking yes
  ProxyCommand cloudflared access ssh --hostname %h
EOF
chmod 0600 ~/.ssh/config
