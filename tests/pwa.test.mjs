import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const manifest = JSON.parse(readFileSync(new URL('../manifest.webmanifest', import.meta.url), 'utf8'));
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const serviceWorker = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

test('installed app describes the midyear exam and permits landscape', () => {
  assert.match(manifest.name, /מתמטיקה.*כיתה ד/);
  assert.match(manifest.description, /16\.12\.26/);
  assert.equal(manifest.orientation, 'any');
  assert.match(html, /16\.12\.26/);
});

test('service worker uses a new cache version', () => {
  assert.match(serviceWorker, /const VERSION = 'noamtv-v2'/);
});
