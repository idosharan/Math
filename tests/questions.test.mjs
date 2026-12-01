import assert from 'node:assert/strict';
import test from 'node:test';
import { words, buildExam, buildLevel, WORLDS } from '../assets/js/questions.js';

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

test('reads zero and the upper grade-four number boundary in Hebrew', () => {
  assert.equal(words(0), 'אפס');
  assert.equal(words(100_000), 'מאה אלף');
  assert.match(words(99_999), /אלף/);
  assert.notEqual(words(99_999), '');
  assert.doesNotMatch(words(99_999), /undefined|null/);
});

test('number-world rounds stay in range and include five- and six-digit values', () => {
  const rounds = withSeed(20261130, () =>
    Array.from({ length: 60 }, () => buildLevel('blocks', 3, 10)).flat());
  const serialized = rounds.map(question => JSON.stringify(question)).join('\n');
  assert.match(serialized, /(?:1[1-9]|[2-9]\d|100),\d{3}/);
  assert.ok(rounds.some(question => typeof question.answer === 'number' && question.answer > 10_000),
    'the number world should generate values above the old 10,000 ceiling');
  for (const question of rounds) {
    if (typeof question.answer === 'number') {
      assert.ok(question.answer >= 0 && question.answer <= 100_000);
    }
    for (const option of question.options || []) {
      if (typeof option === 'number') assert.ok(option >= 0 && option <= 100_000);
    }
  }
});

test('number, sequence, and number-line rounds keep numeric values in range', () => {
  const questions = withSeed(991226, () => [
    ...Array.from({ length: 60 }, () => buildLevel('blocks', 3, 10)).flat(),
    ...Array.from({ length: 60 }, () => buildLevel('obby', 3, 10)).flat(),
  ]);
  for (const question of questions) {
    const sequenceValues = Array.isArray(question.seq)
      ? question.seq.filter(value => value !== '?').map(value => Number(value.replace(/,/g, '')))
      : [];
    const lineValues = question.line
      ? [question.line.a, question.line.a + question.line.s * question.line.k]
      : [];
    const numbers = [question.answer, ...sequenceValues, ...lineValues]
      .filter(value => typeof value === 'number');
    assert.ok(numbers.every(value => value >= 0 && value <= 100_000));
  }
});

test('sequence and number-line answers match their generated data', () => {
  const questions = withSeed(71226, () => buildLevel('obby', 3, 500));
  const toNumber = value => Number(value.replace(/,/g, ''));
  for (const question of questions) {
    if (question.seq && !question.explain[0].startsWith('ההפרשים גדלים:')) {
      const missing = question.seq.indexOf('?');
      if (missing >= 0) {
        const values = question.seq.map(value => value === '?' ? null : toNumber(value));
        const firstPair = values.findIndex((value, i) => value != null && values[i + 1] != null);
        const step = values[firstPair + 1] - values[firstPair];
        assert.equal(question.answer, values[firstPair] + (missing - firstPair) * step);
      } else {
        const step = toNumber(question.seq[1]) - toNumber(question.seq[0]);
        assert.equal(question.answer, `${step > 0 ? '+' : '−'}${Math.abs(step).toLocaleString('en-US')}`);
      }
    }
    if (question.line?.mark != null) {
      assert.equal(question.answer, question.line.a + question.line.s * question.line.mark);
    } else if (question.line) {
      const target = toNumber(question.text.match(/המקום של ([\d,]+)/)[1]);
      assert.equal(question.answer, (target - question.line.a) / question.line.s);
    }
  }
});

test('number comparisons and expanded forms have correct answers', () => {
  const questions = withSeed(81226, () => buildLevel('blocks', 3, 500));
  const valueOf = expression => expression.split('+')
    .reduce((sum, term) => sum + Number(term.trim().replace(/,/g, '')), 0);
  for (const question of questions) {
    if (question.kind === 'compare') {
      const left = valueOf(question.left);
      const right = valueOf(question.right);
      assert.equal(question.answer, left > right ? '>' : left < right ? '<' : '=');
    }
    if (question.expr?.endsWith('= ?')) {
      assert.equal(valueOf(question.expr.replace(/= \?$/, '')), question.answer);
    }
    if (question.words) assert.equal(question.words, words(question.answer));
    if (question.text === 'איך קוראים את המספר?') {
      assert.equal(question.answer, words(Number(question.expr.replace(/,/g, ''))));
    }
  }
});

test('geometry rounds cover line relationships, quadrilaterals, and metric units', () => {
  const questions = withSeed(161226, () =>
    Array.from({ length: 5 }, () => buildLevel('stadium', 3, 100)).flat());
  const content = questions.map(question =>
    [question.text, question.hint, ...question.explain, JSON.stringify(question.shape),
      JSON.stringify(question.ruler)].join(' ')).join('\n');
  assert.ok(content.includes('מקביל'));
  assert.ok(content.includes('מאונך'));
  assert.ok(content.includes('ריבוע') || content.includes('מלבן'));
  assert.ok(/סמוכ|נגדיות|נגדיים/.test(content));
  assert.ok(/ס״מ|מטר/.test(content));
  assert.ok(questions.some(question => question.ruler));
  const lineShapes = questions.filter(question => question.shape?.kind === 'lines');
  assert.ok(lineShapes.length > 0);
  assert.ok(lineShapes.some(question => question.shape.pairs.some(pair => pair.relation === 'parallel')));
  assert.ok(lineShapes.some(question => question.shape.pairs.some(pair => pair.relation === 'perpendicular')));
  for (const question of lineShapes) for (const pair of question.shape.pairs) {
    const [[ax, ay, bx, by], [cx, cy, dx, dy]] = pair.lines;
    const u = [bx - ax, by - ay], v = [dx - cx, dy - cy];
    if (pair.relation === 'parallel') assert.equal(u[0] * v[1] - u[1] * v[0], 0);
    if (pair.relation === 'perpendicular') assert.equal(u[0] * v[0] + u[1] * v[1], 0);
  }
  for (const question of questions) {
    const meterQuestion = question.text.match(/כמה סנטימטרים יש ב־(\d+) מטרים/);
    if (meterQuestion) assert.equal(question.answer, Number(meterQuestion[1]) * 100);
    if (question.shape?.kind === 'quadrilateral') {
      const lengths = question.shape.sideLabels;
      assert.equal(lengths.length, 4);
      if (question.answer === 'ריבוע') assert.equal(new Set(lengths).size, 1);
      if (question.answer === 'מלבן') assert.ok(new Set(lengths).size > 1);
      assert.deepEqual(question.shape.rightCorners, [0, 1, 2, 3]);
    }
  }
});

test('every generated choice has unique options and includes its answer', () => {
  const questions = withSeed(41026, () => WORLDS.flatMap(world =>
    [1, 2, 3].flatMap(level => buildLevel(world.id, level, 20))));
  for (const question of questions) {
    assert.ok(question.hint);
    assert.ok(Array.isArray(question.explain) && question.explain.length > 0);
    if (question.kind === 'choice') {
      assert.ok(question.options.length >= 2);
      assert.equal(new Set(question.options).size, question.options.length);
      assert.ok(question.options.includes(question.answer));
    }
  }
});

test('one generated geometry round does not repeat the same question payload', () => {
  const key = question => JSON.stringify([
    question.topic, question.text, question.expr, question.words, question.answer,
    question.seq, question.shape, question.line, question.ruler,
  ]);
  const round = withSeed(42026, () => buildLevel('stadium', 3, 10));
  assert.equal(new Set(round.map(key)).size, round.length);
});

test('mock exam contains 20 questions, four from each world topic', () => {
  const questions = withSeed(160126, () => buildExam());
  assert.equal(questions.length, 20);
  for (const world of WORLDS) {
    assert.equal(questions.filter(question => question.topic === world.topic).length, 4);
  }
});
