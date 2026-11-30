# SSH keys for the VM

Public halves only. Nothing here is secret.

| File | What it is | Used by |
|---|---|---|
| `fairy-ci.pub` | CI's key for the `deploy` user. Its private half is the `DEPLOY_SSH_KEY` secret in the GitHub `production` environment. | cloud-init (first boot) and the Ansible `base` role |
| `known_hosts` | The VM's SSH host key, so CI can tell the real VM from an impostor. | the `deploy`, `rollback` and `provision` workflows |

The owner's own key comes from `TF_VAR_deploy_ssh_public_key` (`ops/terraform/README.md`).

- **Rebuilt VM:** it has a new host key. Replace `known_hosts` with the new VM's `/etc/ssh/ssh_host_ed25519_key.pub` before the first workflow run.
- **Rotating CI's key:** generate a new pair, replace `fairy-ci.pub`, run `provision`, then update the secret.
