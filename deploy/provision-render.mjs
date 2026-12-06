/**
 * provision-render.mjs — create/update the Render free web service.
 * Reads credentials from the environment only; never writes them to disk.
 */
const API = 'https://api.render.com/v1';
const KEY = process.env.RENDER_API_KEY;
const OWNER = process.env.RENDER_OWNER_ID;

if (!KEY || !OWNER) { console.error('missing RENDER_API_KEY / RENDER_OWNER_ID'); process.exit(1); }

const headers = {
  'Authorization': `Bearer ${KEY}`,
  'Content-Type': 'application/json',
  'Accept': 'application/json'
};

// Force: does the API accept secret file paths from a git source?
// Render's docs for `repo`: can we point at a public repo + use env vars.
// We use a CONTAINER-less "image" deploy? No — we push branch to a public git
// repo. For this run we test whether Render supports `envVars` + a source.
// The source of truth here is deploy/SOURCE_PLAN.txt.

const list = await fetch(`${API}/services?limit=50`, { headers });
const existing = await list.json();
console.log('existing services:', Array.isArray(existing) ? existing.length : JSON.stringify(existing).slice(0, 200));
