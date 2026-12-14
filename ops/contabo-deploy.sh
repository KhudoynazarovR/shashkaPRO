#!/usr/bin/env bash
set -euo pipefail

pull=false
if [[ ${1:-} == --pull ]]; then
  pull=true
else
  command=${SSH_ORIGINAL_COMMAND:-}
  if [[ ! "$command" =~ ^deploy\ ([0-9a-f]{40})$ ]]; then
    echo 'Expected deploy followed by a commit SHA.' >&2
    exit 2
  fi
  target=${BASH_REMATCH[1]}
fi

exec 9>/run/lock/shashkapro-deploy.lock
flock -w 60 9
cd /opt/shashkaPRO

if [[ $(git branch --show-current) != main ]]; then
  echo 'Deploy requires the Contabo checkout to be on main.' >&2
  exit 1
fi

git fetch --no-tags origin refs/heads/main:refs/remotes/origin/main
remote=$(git rev-parse origin/main)
if "$pull"; then
  target=$remote
elif [[ "$remote" != "$target" ]]; then
  echo 'A newer main commit superseded this workflow. No changes deployed.'
  exit 0
fi

previous=$(git rev-parse HEAD)
failed_release=${STATE_DIRECTORY:-/var/lib/shashkapro-auto-deploy}/failed-release
if "$pull" && [[ -f "$failed_release" && $(cat "$failed_release") == "$target" ]]; then
  echo "Waiting for a new release after the failed deployment of $target."
  exit 0
fi
if "$pull" && git merge-base --is-ancestor "$target" "$previous"; then
  exit 0
fi
if "$pull"; then
  runs=$(curl --fail --silent --show-error --max-time 15 \
    -H 'Accept: application/vnd.github+json' \
    "https://api.github.com/repos/KhudoynazarovR/shashkaPRO/actions/workflows/contabo-deploy.yml/runs?branch=main&event=push&head_sha=$target&per_page=1")
  if ! node -e '
    const response = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
    const run = response.workflow_runs?.[0];
    process.exitCode = run?.head_sha === process.argv[1] && run.conclusion === "success" ? 0 : 1;
  ' "$target" <<< "$runs"; then
    echo "Waiting for successful GitHub checks for $target."
    exit 0
  fi
fi
# O'yin ketayotganda qayta ishga tushirmaymiz: o'yinchilar «Tizim yangilanmoqda» oynasini ko'radi,
# xotiradagi o'yinlar (Ugolki, Xotira) yo'qoladi. Taymer har daqiqada qayta tekshiradi.
# Eng ko'pi bilan MAX_WAIT soniya kutiladi, keyin baribir chiqariladi.
state_dir=${STATE_DIRECTORY:-/var/lib/shashkapro-auto-deploy}
mkdir -p "$state_dir"
pending="$state_dir/pending-release"
max_wait=${SHASHKAPRO_DEPLOY_MAX_WAIT:-1200}
if [[ ! -f "$pending" || $(sed -n 1p "$pending") != "$target" ]]; then
  printf '%s\n%s\n' "$target" "$(date +%s)" > "$pending"
fi
since=$(sed -n 2p "$pending")
live=$(curl --fail --silent --max-time 5 -H 'Cache-Control: no-cache' "https://shashkapro.uz/health?live=1" |
  node -e '
    let s = "";
    process.stdin.on("data", d => s += d);
    process.stdin.on("end", () => { try { console.log(Number(JSON.parse(s).live) || 0); } catch (e) { console.log(0); } });
  ') || live=0
waited=$(( $(date +%s) - since ))
if (( live > 0 && waited < max_wait )); then
  echo "Deploy deferred: $live active games (waited ${waited}s of ${max_wait}s). The timer will retry."
  exit 0
fi
rm -f "$pending"

if git rev-parse --verify -q MERGE_HEAD >/dev/null ||
   git rev-parse --verify -q CHERRY_PICK_HEAD >/dev/null ||
   git rev-parse --verify -q REVERT_HEAD >/dev/null; then
  echo 'Contabo checkout has an operation in progress.' >&2
  exit 1
fi
# These files also receive live writes. Git stops the merge if it would overwrite local changes.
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

if git merge-base --is-ancestor "$target" "$previous"; then
  health "$target"
  echo "Already deployed: $target"
  exit 0
fi

if ! GIT_MERGE_AUTOEDIT=no git -c user.name='ShashkaPRO Deploy' \
  -c user.email='deploy@shashkapro.uz' merge --no-edit "$target"; then
  if git rev-parse --verify -q MERGE_HEAD >/dev/null; then
    git merge --abort
    if "$pull"; then printf '%s\n' "$target" > "$failed_release"; fi
  fi
  echo 'Could not merge origin/main. Service left running.' >&2
  exit 1
fi

prepare() {
  node --check server.js || return
  local diff_status=0
  git diff --quiet "$1" "$2" -- package.json package-lock.json engine/ || diff_status=$?
  case "$diff_status" in
    0) return 0 ;;
    1) npm install --package-lock=false --no-audit --no-fund ;;
    *) return "$diff_status" ;;
  esac
}

deployed=$(git rev-parse HEAD)
if prepare "$previous" "$deployed" && systemctl restart shashkapro && health "$target"; then
  if "$pull"; then rm -f "$failed_release"; fi
  echo "Deployed: $target"
  exit 0
fi

echo "Deploy failed. Restoring $previous." >&2
if "$pull"; then printf '%s\n' "$target" > "$failed_release"; fi
git reset --keep "$previous"
prepare "$deployed" "$previous"
systemctl restart shashkapro
health "$previous"
echo "Previous release restored: $previous" >&2
exit 1
