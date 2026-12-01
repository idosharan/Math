import assert from 'node:assert/strict';
import test from 'node:test';
import { buildChallenge, WORLDS } from '../assets/js/questions.js';

function withSeed(seed, callback) {
  const original = Math.random;
  let state = seed >>> 0;
  Math.random = () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x1_0000_0000;
  };
  try {
    return callback();
  } finally {
    Math.random = original;
  }
}

test('mixed short challenge contains five curriculum topics', () => {
  const questions = withSeed(51226, () => buildChallenge(null, 5));
  assert.equal(questions.length, 5);
  assert.deepEqual(
    [...new Set(questions.map(question => question.topic))].sort(),
    [...new Set(WORLDS.map(world => world.topic))].sort(),
  );
});

test('world challenge questions all use the selected topic', () => {
  const questions = withSeed(41226, () => buildChallenge('stadium', 5));
  assert.equal(questions.length, 5);
  assert.ok(questions.every(question => question.topic === 'geometry'));
});

test('challenge questions have valid feedback and choice sets', () => {
  const questions = withSeed(81226, () => buildChallenge(null, 5));
  for (const question of questions) {
    assert.ok(question.hint);
    assert.ok(Array.isArray(question.explain) && question.explain.length > 0);
    if (question.kind === 'choice') {
      assert.equal(new Set(question.options).size, question.options.length);
      assert.ok(question.options.includes(question.answer));
    }
  }
});

test('unknown world challenges are rejected', () => {
  assert.throws(() => buildChallenge('unknown-world', 5), RangeError);
});
