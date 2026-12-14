// Loads the game's plain browser scripts (they share globals, no modules) into one sandbox for testing.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const root = new URL('..', import.meta.url);
export function load(...files) {
  const code = files.map((f) => readFileSync(new URL(f, root), 'utf8')).join('\n;\n');
  const ctx = vm.createContext({});
  return vm.runInContext(`${code}\n;({ PLACES, FEELINGS, GUIDES, STORIES, SUBJECT_IDEAS, IN_SEASON, Gen, Help })`, ctx);
}
