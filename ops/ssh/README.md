# SSH keys for the VM

Public halves only. Nothing here is secret.

| File | What it is | Used by |
|---|---|---|
| `fairy-ci.pub` | CI's key for the `deploy` user. Its private half is the `DEPLOY_SSH_KEY` secret in the GitHub `production` environment. | cloud-init (first boot) and the Ansible `base` role |
| `known_hosts` | The VM's SSH host key, so CI can tell the real VM from an impostor. | the `deploy`, `rollback` and `provision` workflows |

The owner's own key comes from `TF_VAR_deploy_ssh_public_key` (`ops/terraform/README.md`).

- **Rebuilt VM:** it has a new host key, and the workflows refuse to connect until `known_hosts` has it. The owner's browser isn't needed: from `ops/terraform/`, read it with CI's service token and the owner's key, then check the fingerprint on the VM itself:

  ```sh
  source .env
  export TUNNEL_SERVICE_TOKEN_ID=$(terraform output -raw ci_access_client_id)
  export TUNNEL_SERVICE_TOKEN_SECRET=$(terraform output -raw ci_access_client_secret)
  ssh -F /dev/null -o IdentitiesOnly=yes -i ~/.ssh/id_ed25519 \
    -o UserKnownHostsFile=/tmp/new_known_hosts -o StrictHostKeyChecking=accept-new \
    -o ProxyCommand='cloudflared access ssh --hostname %h' \
    deploy@fairy-ssh.obogoni.dev 'ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub'
  ssh-keygen -lf /tmp/new_known_hosts   # must print the same fingerprint
  ```

  Then put `/tmp/new_known_hosts`'s line in `known_hosts` with a PR. Merging it runs `provision`.
- **Rotating CI's key:** generate a new pair with the comment `fairy-ci` (`ssh-keygen -t ed25519 -C fairy-ci`), replace `fairy-ci.pub`, run the `base` role from the laptop (CI's old key is about to stop working), then update the `DEPLOY_SSH_KEY` secret. The role removes every `fairy-ci` key except the new one.
