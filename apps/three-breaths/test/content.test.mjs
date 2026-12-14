import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './load.mjs';

const { PLACES, FEELINGS, GUIDES, STORIES, SUBJECT_IDEAS, IN_SEASON, Gen, Help } =
  load('js/verses.js', 'js/generator.js', 'js/help.js');

test('every place is complete', () => {
  const ids = PLACES.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length, 'place ids are unique');
  for (const p of PLACES) {
    assert.ok(GUIDES[p.guide], `${p.id}: its guide exists`);
    assert.ok(p.greet.length > 0, `${p.id}: has a greeting`);
    assert.ok(Object.keys(p.subjects).length >= 2, `${p.id}: at least two things to look at`);
    for (const [id, s] of Object.entries(p.subjects)) {
      assert.ok(s.five.length >= 3, `${p.id}/${id}: at least three 5-syllable lines`);
      assert.ok(s.seven.length >= 3, `${p.id}/${id}: at least three 7-syllable lines`);
      assert.ok(SUBJECT_IDEAS[id], `${p.id}/${id}: has noticing prompts for "Ask Ren for ideas"`);
      for (const line of [...s.five, ...s.seven]) assert.equal(line, line.trim(), `no stray spaces: "${line}"`);
    }
  }
});

test('every month has a place in season, and it exists', () => {
  for (let m = 0; m < 12; m++) assert.ok(PLACES.some((p) => p.id === IN_SEASON[m]), `month ${m}`);
});

test('every feeling offers at least three closing lines', () => {
  for (const [id, f] of Object.entries(FEELINGS)) {
    assert.ok(f.label, id);
    assert.ok(f.lines.length >= 3, id);
  }
});

test('every guide has a story', () => {
  for (const id of Object.keys(GUIDES)) assert.ok(STORIES[id]?.length > 0, id);
});

test("Ren's generator makes fresh, clean lines for every subject, time and weather", () => {
  const times = ['dawn', 'day', 'dusk', 'night'];
  const weathers = ['clear', 'rain', 'snow', 'leaves', 'sand'];
  let made = 0;
  for (const p of PLACES) {
    for (const id of Object.keys(p.subjects)) {
      for (const time of times) {
        for (const weather of weathers) {
          for (const count of [5, 7]) {
            const ctx = { time, weather, fog: 1 };
            const lines = Gen.lines(id, count, 4, ctx);
            made += lines.length;
            assert.equal(new Set(lines).size, lines.length, `${id} ${count}: no duplicates`);
            for (const l of lines) {
              assert.doesNotMatch(l, /[{}]|undefined|\s{2}/, `${id}: "${l}" is fully filled in`);
              assert.equal(l, l.trim());
            }
            const again = Gen.lines(id, count, 4, ctx, lines);
            for (const l of again) assert.ok(!lines.includes(l), `${id}: avoids lines already shown`);
          }
        }
      }
    }
  }
  assert.ok(made > 500, `generator produced ${made} lines`);
});

test('the generator offers closing lines for every feeling', () => {
  for (const f of Object.keys(FEELINGS)) {
    const lines = Gen.feelingLines(f, 3);
    assert.ok(lines.length > 0, f);
    for (const l of lines) assert.doesNotMatch(l, /[{}]|undefined/, `${f}: "${l}"`);
  }
  assert.equal(Gen.feelingLines('not-a-feeling', 3).length, 0);
});

test('Help now lists crisis lines with dialable numbers', () => {
  assert.ok(Help.LINES.some((l) => l.call === '988'), 'US and Canada 988');
  for (const l of Help.LINES) {
    assert.ok(l.name && l.where, l.call);
    assert.match(l.call, /^[\d ]+$/);
    if (l.text) assert.match(l.text, /^[\d ]+$/);
  }
  assert.match(Help.ELSEWHERE, /^https:\/\//);
  assert.equal(Help.GROUND.length, 5, 'five steps, one sense at a time');
});
