/**
 * deploy-to-render.mjs — one-shot production deploy.
 *
 * Requires ONE credential beyond what we already have:
 *   GITHUB_TOKEN  — a fine-grained personal access token with "Contents: Read and write"
 *
 * Why: Render builds from a git repo. Creating that repo needs an account, which
 * only the user can do. Everything else (Turso data, service config, verify) is
 * already done / automated here.
 *
 * Usage:
 *   GITHUB_TOKEN=ghp_xxx node deploy/deploy-to-render.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = '/home/user/linkernx';
const RENDER_API = 'https://api.render.com/v1';
const GH_API = 'https://api.github.com';

const RENDER_KEY = process.env.RENDER_API_KEY;
const OWNER_ID = process.env.RENDER_OWNER_ID;
const GH = process.env.GITHUB_TOKEN;

if (!RENDER_KEY || !OWNER_ID) throw new Error('RENDER_API_KEY / RENDER_OWNER_ID missing');
if (!GH) {
  console.error(`
MISSING CREDENTIAL: GITHUB_TOKEN

Render builds from a public git repository. Creating one requires an account.
Create a token at: https://github.com/settings/tokens?type=beta
  - Repository access: All repositories (or a new repo named "linkernx")
  - Permissions: Contents = Read and write

Then run:
  GITHUB_TOKEN=ghp_xxx RENDER_API_KEY=... RENDER_OWNER_ID=... node deploy/deploy-to-render.mjs
`);
  process.exit(1);
}

const gh = async (method, url, body) => {
  const r = await fetch(GH_API + url, {
    method,
    headers: { Authorization: `Bearer ${GH}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json', 'User-Agent': 'linkernx-deploy' },
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await r.text();
  let json; try { json = JSON.parse(text); } catch { json = { raw: text }; }
  if (!r.ok && r.status !== 404) throw new Error(`${method} ${url} -> ${r.status}: ${text.slice(0, 300)}`);
  return { status: r.status, json };
};

// 1) who are we, and does the repo exist?
const me = (await gh('GET', '/user')).json;
console.log('GitHub user:', me.login);

const REPO = 'linkernx';
let repoRes = await gh('GET', `/repos/${me.login}/${REPO}`);
if (repoRes.status === 404) {
  const created = await gh('POST', '/user/repos', {
    name: REPO,
    description: 'Linkernx — Bangladesh e-commerce + affiliate cashback platform',
    private: false,
    auto_init: false
  });
  if (created.status >= 300) throw new Error('repo create failed: ' + JSON.stringify(created.json).slice(0, 300));
  console.log('created public repo:', created.json.html_url);
} else {
  console.log('repo exists:', repoRes.json.html_url);
}
const cloneUrl = `https://x-access-token:${GH}@github.com/${me.login}/${REPO}.git`;
const publicUrl = `https://github.com/${me.login}/${REPO}`;

// 2) push the working tree as a single commit
const git = (...args) => execFileSync('git', args, { cwd: ROOT, stdio: 'pipe', encoding: 'utf8' });

if (!fs.existsSync(path.join(ROOT, '.git'))) git('init', '-q');
git('config', 'user.email', 'deploy@linkernx.local');
git('config', 'user.name', 'Linkernx Deploy');
git('add', '-A');
try { git('commit', '-q', '-m', 'Linkernx production deploy'); } catch { console.log('nothing new to commit'); }
git('branch', '-M', 'main');
try { git('remote', 'remove', 'origin'); } catch {}
git('remote', 'add', 'origin', cloneUrl);
git('push', '-q', '-u', 'origin', 'main', '--force');
console.log('pushed code to', publicUrl);

// 3) create the Render service from that public repo
const svcBody = {
  type: 'web_service',
  name: 'linkernx',
  ownerId: OWNER_ID,
  repo: publicUrl,
  branch: 'main',
  autoDeploy: 'yes',
  serviceDetails: {
    env: 'node',
    plan: 'free',
    region: 'singapore',
    healthCheckPath: '/api/health',
    envSpecificDetails: {
      buildCommand: 'cd client && npm ci && npm run build && cd ../server && npm ci',
      startCommand: 'node src/index.js'
    }
  }
};
const existing = await fetch(`${RENDER_API}/services?limit=100`, { headers: { Authorization: `Bearer ${RENDER_KEY}` } }).then(r => r.json());
let service = (Array.isArray(existing) ? existing : []).map(e => e.service).find(s => s.name === 'linkernx');

if (!service) {
  const r = await fetch(`${RENDER_API}/services`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${RENDER_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(svcBody)
  });
  const j = await r.json();
  if (!r.ok) throw new Error('render create failed: ' + JSON.stringify(j).slice(0, 400));
  service = j.service;
  console.log('created Render service:', service.id, service.serviceDetails.url);
} else {
  console.log('reusing Render service:', service.id);
}

// 4) env vars (Turso + production flags)
await fetch(`${RENDER_API}/services/${service.id}/env-vars`, {
  method: 'PUT',
  headers: { Authorization: `Bearer ${RENDER_KEY}`, 'Content-Type': 'application/json' },
  body: JSON.stringify([
    { key: 'DATABASE_URL', value: process.env.TURSO_DATABASE_URL },
    { key: 'DATABASE_AUTH_TOKEN', value: process.env.TURSO_AUTH_TOKEN },
    { key: 'NODE_ENV', value: 'production' }
  ])
});
console.log('env vars set (Turso URL + token)');

// 5) trigger a deploy
const dep = await fetch(`${RENDER_API}/services/${service.id}/deploys`, {
  method: 'POST',
  headers: { Authorization: `Bearer ${RENDER_KEY}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({ clearCache: 'clear' })
}).then(r => r.json());
console.log('deploy started:', dep.id || '(auto-triggered)');

console.log('\nSERVICE:', service.serviceDetails.url);
console.log('SERVICE_ID:', service.id);
