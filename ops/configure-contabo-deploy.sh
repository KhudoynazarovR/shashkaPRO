#!/usr/bin/env bash
set -euo pipefail

repo=KhudoynazarovR/shashkaPRO
host=${1:-shashkapro.uz}
[[ "$host" =~ ^[a-zA-Z0-9][a-zA-Z0-9.-]*$ ]]
[[ $EUID == 0 ]]
command -v gh >/dev/null || { echo 'Install GitHub CLI (gh) and sign in before setup.' >&2; exit 1; }
gh auth status
gh repo view "$repo" --json nameWithOwner >/dev/null
test -r /etc/ssh/ssh_host_ed25519_key.pub

umask 077
key_dir=$(mktemp -d)
trap 'rm -rf "$key_dir"' EXIT
ssh-keygen -q -t ed25519 -N '' -C shashkapro-contabo-deploy -f "$key_dir/key"
read -r key_type host_key _ < /etc/ssh/ssh_host_ed25519_key.pub

install -o root -g root -m 0755 "$(dirname "$0")/contabo-deploy.sh" /usr/local/sbin/shashkapro-deploy
mkdir -p -m 0700 /root/.ssh
touch /root/.ssh/authorized_keys
chmod 0600 /root/.ssh/authorized_keys
printf 'restrict,command="/usr/local/sbin/shashkapro-deploy" %s\n' "$(cat "$key_dir/key.pub")" >> /root/.ssh/authorized_keys

gh secret set CONTABO_KNOWN_HOSTS --repo "$repo" --body "$host $key_type $host_key"
gh secret set CONTABO_SSH_KEY --repo "$repo" < "$key_dir/key"
gh variable set CONTABO_HOST --repo "$repo" --body "$host"
echo 'Contabo deploy configured.'
