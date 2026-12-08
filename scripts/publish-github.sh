#!/usr/bin/env bash
# 拾鲜 · 一键发布到 GitHub
# 用法：bash scripts/publish-github.sh
# 只问三件事：用户名、仓库名、令牌。令牌只在本机内存和临时文件中使用，不落盘、不外发。
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

command -v node >/dev/null 2>&1 || { echo "缺少 node，无法继续。"; exit 1; }
command -v git  >/dev/null 2>&1 || { echo "缺少 git，无法继续。";  exit 1; }

printf '\033[1m拾鲜 · 一键发布到 GitHub\033[0m\n'
printf '需要：GitHub 用户名 + 一个 classic PAT（Settings → Developer settings → Tokens (classic) → Generate new token，勾选 \033[1mrepo\033[0m）\n\n'

read -rp "GitHub 用户名： " GH_USER
read -rp "仓库名 [shixian-ai-fridge]： " GH_REPO
GH_REPO="${GH_REPO:-shixian-ai-fridge}"
printf 'Personal Access Token（输入不回显，粘贴后回车）： '
read -rs GH_TOKEN
echo

if [ -z "$GH_USER" ] || [ -z "$GH_TOKEN" ]; then
  echo "用户名或令牌为空，已退出。"
  exit 1
fi

set +e
printf '%s\n%s\n' "$GH_USER" "$GH_TOKEN" | node "$ROOT/scripts/publish-github.js" "$GH_REPO"
STATUS=$?
set -e
unset GH_TOKEN
exit $STATUS
