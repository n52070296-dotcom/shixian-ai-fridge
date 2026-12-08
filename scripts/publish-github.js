#!/usr/bin/env node
/**
 * 拾鲜 · GitHub 发布助手
 * 由 scripts/publish-github.sh 调用，从 stdin 读用户名与令牌：
 *   line1 = GitHub 用户名, line2 = Personal Access Token
 * 用法：node publish-github.js [仓库名]
 *
 * 做的事：校验身份 → 建公开仓库 → 推送 main → 开启 GitHub Pages → 等构建完成后打印链接
 */
'use strict';
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const API = 'https://api.github.com';
const REPO_NAME = (process.argv[2] || 'shixian-ai-fridge').trim();
const REPO_DESC = '拾鲜 · AI 冰箱食材管家 —— 单文件纯前端作品：票据解析、临期推断、出菜推荐、浪费复盘（T4「AI+生活」赛道）';
const ROOT = path.resolve(__dirname, '..');

const say = (s = '') => process.stdout.write(s + '\n');
const step = (s) => say('\n\x1b[1m▶ ' + s + '\x1b[0m');
const ok = (s) => say('  \x1b[32m✓\x1b[0m ' + s);
const warn = (s) => say('  \x1b[33m!\x1b[0m ' + s);

function die(msg) {
  say('\n\x1b[31m✗ ' + msg + '\x1b[0m');
  process.exit(1);
}

function readStdinLines() {
  const data = fs.readFileSync(0, 'utf8');
  const lines = data.split('\n').map((l) => l.replace(/\r$/, ''));
  return { user: (lines[0] || '').trim(), token: (lines[1] || '').trim() };
}

const { user: INPUT_USER, token: TOKEN } = readStdinLines();
if (!INPUT_USER || !TOKEN) die('没有拿到用户名或令牌，请重新运行脚本。');

async function api(method, endpoint, body) {
  const res = await fetch(API + endpoint, {
    method,
    headers: {
      Authorization: 'Bearer ' + TOKEN,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'shixian-publish-script',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* 非 JSON */ }
  return { status: res.status, json, text };
}

function git(args, extraEnv) {
  return execFileSync('git', args, {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, ...(extraEnv || {}) },
    encoding: 'utf8',
  }).trim();
}

async function main() {
  say('拾鲜 · 发布到 GitHub');

  // 1. 校验令牌身份
  step('校验 GitHub 令牌');
  const me = await api('GET', '/user');
  if (me.status === 401) die('令牌无效或已过期。请重新创建一个 classic PAT（勾选 repo 权限）。');
  if (me.status !== 200) die('无法访问 GitHub API（HTTP ' + me.status + '）。检查手机网络后重试。');
  const login = me.json.login;
  const uid = me.json.id;
  if (login.toLowerCase() !== INPUT_USER.toLowerCase()) {
    die('令牌属于账号 ' + login + '，与输入的 ' + INPUT_USER + ' 不一致。用同一个账号重新运行。');
  }
  ok('已登录：' + login);

  const authorEmail = uid + '+' + login + '@users.noreply.github.com';

  // 2. 建仓库（已存在就复用）
  step('准备仓库 ' + login + '/' + REPO_NAME);
  const exists = await api('GET', '/repos/' + login + '/' + REPO_NAME);
  let repoUrl;
  if (exists.status === 200) {
    repoUrl = exists.json.html_url;
    warn('仓库已存在，直接推送到它：' + repoUrl);
  } else if (exists.status === 404) {
    const created = await api('POST', '/user/repos', {
      name: REPO_NAME,
      description: REPO_DESC,
      private: false,
      has_issues: true,
      has_wiki: false,
      auto_init: false,
    });
    if (created.status !== 201) {
      const msg = (created.json && created.json.message) || created.text.slice(0, 200);
      die('创建仓库失败（HTTP ' + created.status + '）：' + msg);
    }
    repoUrl = created.json.html_url;
    ok('已创建公开仓库：' + repoUrl);
  } else {
    die('查询仓库失败（HTTP ' + exists.status + '）。');
  }

  // 3. 本地提交
  step('准备本地提交');
  let isRepo = true;
  try { git(['rev-parse', '--git-dir']); } catch { isRepo = false; }
  if (!isRepo) {
    git(['init', '-q', '-b', 'main']);
    ok('已初始化 Git 仓库');
  }
  git(['config', 'user.name', '刘文钦']);
  git(['config', 'user.email', authorEmail]);
  git(['add', '-A']);

  let hasCommit = true;
  try { git(['rev-parse', 'HEAD']); } catch { hasCommit = false; }
  let staged = false;
  try { git(['diff', '--cached', '--quiet']); } catch { staged = true; }

  const branchProbe = await api('GET', '/repos/' + login + '/' + REPO_NAME + '/branches/main');
  const remoteBranchExists = branchProbe.status === 200;

  if (!hasCommit) {
    git(['commit', '-q', '-m', 'feat: 拾鲜 · AI 冰箱食材管家（T4 赛道参赛作品）']);
    ok('已创建首个提交');
  } else if (!remoteBranchExists) {
    git(['commit', '-q', '--amend', '--reset-author', '--no-edit']);
    ok('已把提交作者设为 ' + login);
  } else if (staged) {
    git(['commit', '-q', '-m', 'docs: 更新 README 与发布说明']);
    ok('已提交本地改动（README 等）');
  } else {
    ok('本地没有新改动，直接复用已有提交');
  }

  // 4. 推送（令牌只进临时 askpass 文件，600 权限，用完即删）
  step('推送代码');
  const remoteUrl = 'https://github.com/' + login + '/' + REPO_NAME + '.git';
  try { git(['remote', 'remove', 'origin']); } catch { /* 没有 remote */ }
  git(['remote', 'add', 'origin', remoteUrl]);

  const askpass = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'shx-')), 'askpass.sh');
  fs.writeFileSync(askpass, '#!/bin/sh\ncase "$1" in\n  *sername*) echo x-access-token ;;\n  *assword*) echo \'' + TOKEN.replace(/'/g, "'\\''") + '\' ;;\nesac\n', { mode: 0o700 });
  let pushed = false;
  const pushEnv = { GIT_ASKPASS: askpass, GIT_TERMINAL_PROMPT: '0' };
  try {
    git(['push', '-u', 'origin', 'main'], pushEnv);
    pushed = true;
  } catch (err) {
    warn('直接推送失败，尝试先合并远端改动再推一次');
    try {
      git(['pull', '--rebase', 'origin', 'main'], pushEnv);
      git(['push', '-u', 'origin', 'main'], pushEnv);
      pushed = true;
    } catch (err2) {
      warn('推送失败：' + String((err2.stderr || err2.message) || '').split('\n').slice(-3).join(' ').trim());
    }
  } finally {
    try { fs.rmSync(path.dirname(askpass), { recursive: true, force: true }); } catch { /* ignore */ }
  }
  if (!pushed) {
    die('代码没有推上去。常见原因：令牌没有 repo 权限 / 仓库已有别人的提交（需先合并）。\n  手动兜底：cd ' + ROOT + ' && git push -u origin main');
  }
  ok('代码已推送：' + repoUrl);

  // 5. 开启 GitHub Pages
  step('开启 GitHub Pages');
  const pages = await api('PUT', '/repos/' + login + '/' + REPO_NAME + '/pages', {
    source: { branch: 'main', path: '/' },
  });
  if (pages.status === 201 || pages.status === 204) ok('已开启 Pages（来源：main 分支根目录）');
  else if (pages.status === 409) ok('Pages 之前已开启，沿用现有配置');
  else warn('自动开启失败（HTTP ' + pages.status + '），请手动：仓库 → Settings → Pages → Source 选 Deploy from a branch → main / (root) → Save');

  const siteUrl = 'https://' + login.toLowerCase() + '.github.io/' + REPO_NAME + '/';
  say('\n  等待首次构建（最多约 2 分钟）');
  let built = false;
  for (let i = 0; i < 24; i++) {
    await new Promise((r) => setTimeout(r, 5000));
    const st = await api('GET', '/repos/' + login + '/' + REPO_NAME + '/pages');
    const status = st.json && st.json.status;
    process.stdout.write('    ' + (i + 1) + '/24 · ' + (status || 'pending') + '\r');
    if (status === 'built') { built = true; break; }
  }
  say('');

  // 6. 结果
  say('\n\x1b[1m════════ 发布完成 ════════\x1b[0m');
  say('代码仓库：' + repoUrl);
  if (built) {
    say('在线演示：' + siteUrl);
    ok('首次构建已完成，可以打开链接验收');
  } else {
    say('在线演示：' + siteUrl + '（构建仍在进行，通常 1–3 分钟）');
    warn('如果 10 分钟后仍打不开，去仓库 Settings → Pages 看构建状态');
  }
  say('\n把这两个链接填进参赛表：作品链接 = 在线演示，代码仓库 = 仓库地址。');
  say('\x1b[33m别忘了：用完去 GitHub → Settings → Developer settings → Tokens 删掉刚才这个令牌。\x1b[0m');
}

main().catch((e) => die(String((e && e.message) || e)));
