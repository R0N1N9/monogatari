import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LINES, ELSEWHERE, GROUNDING, LOW_CALM, dial, telHref, smsHref } from '../index.js';

test('every line has a place, a name and a dialable number', () => {
  assert.ok(LINES.some((l) => l.call === '988'));
  for (const l of LINES) {
    assert.ok(l.where && l.name, l.call);
    assert.match(l.call, /^[\d ]+$/);
    if (l.text) assert.match(l.text, /^[\d ]+$/);
  }
  assert.match(ELSEWHERE, /^https:\/\//);
});

test('grounding walks the five senses, and the low threshold is sane', () => {
  assert.equal(GROUNDING.length, 5);
  assert.ok(LOW_CALM > 0 && LOW_CALM < 50);
});

test('links dial digits only', () => {
  assert.equal(dial('116 123'), '116123');
  assert.equal(telHref('+1 555 0100'), 'tel:+15550100');
  assert.equal(smsHref('0477 13 11 14'), 'sms:0477131114');
});
