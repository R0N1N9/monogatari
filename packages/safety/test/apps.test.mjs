// Until every app imports @terrain/safety directly, this keeps each app's own copy of the
// crisis lines identical to the suite's one source. A changed number fails here, everywhere.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { LINES, ELSEWHERE } from '../index.js';

const root = new URL('../../../', import.meta.url);
const COPIES = ['apps/vagus/js/help.js', 'apps/three-breaths/js/help.js'];

for (const file of COPIES) {
  test(`${file} lists the suite's crisis lines`, () => {
    const url = new URL(file, root);
    assert.ok(existsSync(url), `${file} exists`);
    const src = readFileSync(url, 'utf8');
    for (const l of LINES) {
      for (const key of ['where', 'name', 'call', 'text']) {
        if (l[key]) assert.ok(src.includes(`'${l[key]}'`) || src.includes(`"${l[key]}"`), `${file} has ${key} "${l[key]}"`);
      }
    }
    assert.ok(src.includes(ELSEWHERE), `${file} links ${ELSEWHERE}`);
  });
}
