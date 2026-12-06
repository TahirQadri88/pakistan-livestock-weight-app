// Packs the portal pages (portal/) into src/portal-files.js so the Worker can serve them itself.
// Run after changing anything in portal/:  node worker/build-portal.mjs
import { readFileSync, readdirSync, writeFileSync, statSync } from 'node:fs';
const root = new URL('./portal/', import.meta.url), TYPES = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', woff2: 'font/woff2', png: 'image/png' };
const files = {};
const walk = dir => { for (const name of readdirSync(new URL(dir, root))) { const rel = dir + name; if (statSync(new URL(rel, root)).isDirectory()) walk(rel + '/'); else if (TYPES[name.split('.').pop()]) files['/' + rel] = [TYPES[name.split('.').pop()], readFileSync(new URL(rel, root)).toString('base64')]; } };
walk('');
writeFileSync(new URL('./src/portal-files.js', import.meta.url), '// Made by build-portal.mjs. Do not edit by hand.\nexport const FILES = ' + JSON.stringify(files) + ';\n');
console.log(Object.keys(files).join(' '));
