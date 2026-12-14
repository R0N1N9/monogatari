import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { css } from './build.mjs';

test('tokens.css is up to date with tokens.json', () => {
  assert.equal(readFileSync(new URL('tokens.css', import.meta.url), 'utf8'), css(), 'run: npm run build -w @terrain/ui');
});

test('both themes define the same tokens', () => {
  const t = JSON.parse(readFileSync(new URL('tokens.json', import.meta.url), 'utf8'));
  assert.deepEqual(Object.keys(t.themes.night).sort(), Object.keys(t.themes.candlelight).sort());
});
