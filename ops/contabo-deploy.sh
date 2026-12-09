#!/usr/bin/env bash
set -euo pipefail

command=${SSH_ORIGINAL_COMMAND:-}
if [[ ! "$command" =~ ^deploy\ ([0-9a-f]{40})$ ]]; then
  echo 'Expected deploy followed by a commit SHA.' >&2
  exit 2
fi
target=${BASH_REMATCH[1]}

exec 9>/run/lock/shashkapro-deploy.lock
flock -w 60 9
cd /opt/shashkaPRO

if [[ $(git branch --show-current) != main ]]; then
  echo 'Deploy requires the Contabo checkout to be on main.' >&2
  exit 1
fi

git fetch --no-tags origin refs/heads/main:refs/remotes/origin/main
if [[ $(git rev-parse origin/main) != "$target" ]]; then
  echo 'A newer main commit superseded this workflow. No changes deployed.'
  exit 0
fi

previous=$(git rev-parse HEAD)
if ! git merge-base --is-ancestor "$previous" "$target"; then
  echo 'Contabo main has local commits. Reconcile them with origin/main first.' >&2
  git log --oneline --left-right --cherry-pick HEAD...origin/main
  exit 1
fi
# These tracked files also receive live writes. A fast-forward leaves their
# local contents in place, or stops if the target would overwrite them.
if ! git diff --cached --quiet ||
   ! git diff --quiet -- . ':(exclude)feedback.txt' ':(exclude)tournaments.json'; then
  echo 'Contabo has local source edits or staged changes. Review the checkout:' >&2
  git status --short --untracked-files=no >&2
  exit 1
fi

health() {
  local response
  response=$(curl --fail --silent --show-error --retry 10 --retry-delay 2 \
    --max-time 5 -H 'Cache-Control: no-cache' "https://shashkapro.uz/health?deploy=$1") &&
    systemctl is-active --quiet shashkapro &&
    printf '%s' "$response" | node -e '
      let s = "";
      process.stdin.setEncoding("utf8");
      process.stdin.on("data", chunk => s += chunk);
      process.stdin.on("end", () => { if (JSON.parse(s).ok !== true) process.exitCode = 1; });
    '
}

if [[ "$previous" == "$target" ]]; then
  health "$target"
  echo "Already deployed: $target"
  exit 0
fi

install_needed=false
if ! git diff --quiet "$previous" "$target" -- package.json package-lock.json engine/; then
  install_needed=true
fi
prepare() {
  node --check server.js || return
  if "$install_needed"; then
    npm install --package-lock=false --no-audit --no-fund
  fi
}

git merge --ff-only "$target"
if prepare && systemctl restart shashkapro && health "$target"; then
  echo "Deployed: $target"
  exit 0
fi

echo "Deploy failed. Restoring $previous." >&2
git reset --keep "$previous"
prepare
systemctl restart shashkapro
health "$previous"
echo "Previous release restored: $previous" >&2
exit 1
