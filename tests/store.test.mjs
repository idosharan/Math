import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { getStorageError, load, save } from '../assets/js/store.js';

const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

afterEach(() => {
  if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
  else delete globalThis.localStorage;
});

test('old records retain progress and receive optional defaults', () => {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: () => JSON.stringify({ stars: { 'blocks-1': 2 }, exams: [] }) },
  });
  const state = load();
  assert.equal(state.stars['blocks-1'], 2);
  assert.equal(state.settings.calm, false);
  assert.equal(getStorageError(), null);
});

test('failed reads prevent a destructive save', () => {
  let writes = 0;
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem() { throw new Error('blocked'); },
      setItem() { writes++; },
    },
  });
  const state = load();
  assert.equal(getStorageError(), 'read');
  assert.equal(save(state), false);
  assert.equal(writes, 0);
});

test('failed writes are reported instead of looking successful', () => {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: () => '{}',
      setItem() { throw new Error('blocked'); },
    },
  });
  const state = load();
  assert.equal(save(state), false);
  assert.equal(getStorageError(), 'write');
});
