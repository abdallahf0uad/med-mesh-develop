#!/usr/bin/env node
/**
 * Rewrites an Expo static web export for hosting on GitHub Pages at a subpath
 * (e.g. https://<user>.github.io/med-mesh-develop/).
 *
 * Expo emits root-absolute URLs (`/_expo/...`, `/assets/...`, `href="/..."`) and
 * reads `process.env.EXPO_BASE_URL` at runtime for Expo Router. We prefix the
 * root-absolute URLs and set EXPO_BASE_URL before the entry bundle executes.
 */
const fs = require('fs');
const path = require('path');

const dir = path.resolve(process.argv[2] || 'dist');
const base =
  process.env.PAGES_BASE_PATH ||
  (process.env.GITHUB_REPOSITORY ? process.env.GITHUB_REPOSITORY.split('/')[1] : 'med-mesh-develop');
const prefix = `/${base.replace(/^\/+|\/+$/g, '')}`;

if (!fs.existsSync(dir)) {
  throw new Error(`Export directory not found: ${dir}`);
}

let htmlCount = 0;
let jsCount = 0;

function walk(current) {
  for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
    const fullPath = path.join(current, entry.name);
    if (entry.isDirectory()) {
      walk(fullPath);
      continue;
    }

    if (entry.name.endsWith('.html')) {
      const original = fs.readFileSync(fullPath, 'utf8');
      // GitHub Pages serves this app under a subpath (e.g. /med-mesh-develop/).
      // Expo Router's static export resolves its initial URL from
      // window.location.href, which includes the subpath; strip it from the
      // address bar before the bundle boots so routing sees a root-relative
      // path. Assets remain prefixed with the subpath below.
      const bootstrap = `<script>/*medmesh-base*/(function(){var b=${JSON.stringify(prefix.replace(/\/$/, ''))};var p=location.pathname;if(p===b||p.indexOf(b+'/')===0){history.replaceState(null,'',(p.slice(b.length)||'/')+location.search+location.hash);}})();</script>`;
      let updated = original.replace(
        /((?:src|href)=")\/(?!\/)/g,
        `$1${prefix}/`
      );
      if (!updated.includes('/*medmesh-base*/')) {
        updated = updated.replace('</head>', `${bootstrap}</head>`);
      }
      if (updated !== original) {
        fs.writeFileSync(fullPath, updated);
        htmlCount += 1;
      }
    } else if (entry.name.endsWith('.js')) {
      const original = fs.readFileSync(fullPath, 'utf8');
      const updated = original
        .replace(/(["'`])\/(assets\/)/g, `$1${prefix}/$2`)
        .replace(/(["'`])\/(_expo\/)/g, `$1${prefix}/$2`);
      if (updated !== original) {
        fs.writeFileSync(fullPath, updated);
        jsCount += 1;
      }
    }
  }
}

walk(dir);

// GitHub Pages serves 404.html for any refreshed deep link; send the user back
// to the app root (their persisted session restores behind the lock screen).
fs.writeFileSync(
  path.join(dir, '404.html'),
  `<!DOCTYPE html><html><head><meta charset="utf-8"><title>MedMesh</title><script>location.replace(${JSON.stringify(`${prefix}/`)});</script></head><body></body></html>`
);

console.log(`Prepared GitHub Pages export at ${prefix}/ (${htmlCount} HTML, ${jsCount} JS files rewritten).`);
