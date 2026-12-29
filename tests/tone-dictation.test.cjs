const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { compare, split, grade } = require('../js/core/toneDictation.js');

test('цифры, регистр, диакритика и слитные ответы сохраняют тоны', () => {
  for (const answer of ['ni3 hao3', 'NI3HAO3', 'nǐ hǎo', 'nǐhǎo', 'nǐ hao3', 'nǐhǎo'.normalize('NFD')]) {
    assert.ok(compare(answer, 'nǐ hǎo').ok, answer);
  }
  assert.equal(compare('ni3hao4', 'nǐ hǎo').rows[1].issue, 'Тон 4 → 3');
  assert.equal(compare('ni hao', 'nǐ hǎo').ok, false);
  assert.equal(compare('ni3haǒ', 'nǐ hǎo').rows[1].issue, 'Перенеси знак');
  for (const wrong of ['ni63hao3', 'ni33hao3', 'nǐ3hǎo', 'ni3 hao3 ma', '你 好', '', 'nǐ hǎo!']) {
    assert.equal(compare(wrong, 'nǐ hǎo').ok, false, wrong);
  }
});

test('безударный слог, апостроф, ü и окончания с r', () => {
  for (const answer of ['xie4xie0', 'xie4xie5', 'xièxie', 'xie4 xie']) {
    assert.ok(compare(answer, 'xièxie').ok);
  }
  for (const answer of ['nv3er2', 'nu:3 er2', 'nü3 ér', 'nǚ’ér']) {
    assert.ok(compare(answer, "nǚ'ér").ok);
  }
  assert.equal(compare('nu3er2', "nǚ'ér").ok, false);
  assert.equal(compare('lu4se4', 'lǜsè').ok, false);
  assert.equal(compare('lv4se4', 'lǜsè').ok, true);
  assert.ok(compare('na3r', 'nǎr').ok);
  assert.ok(compare('yi4dianr3', 'yìdiǎnr').ok);
  assert.deepEqual(split('yìdiǎnr'), ['yì', 'diǎnr']);
  assert.deepEqual(split('xīngqīwǔ'), ['xīng', 'qī', 'wǔ']);
  assert.deepEqual(split('zǎoshang hǎo'), ['zǎo', 'shang', 'hǎo']);
});

test('диктант принимает словарные тоны и изменение третьего тона перед третьим', () => {
  for (const answer of ['ni3hao3', 'ni2hao3', 'ní hǎo']) {
    const result = grade(answer, 'nǐ hǎo');
    assert.ok(result.ok);
    assert.equal(result.spoken, 'ní hǎo');
  }
  assert.ok(grade('wo3hen2hao3', 'wǒ hěn hǎo').ok);
  assert.ok(grade('wo2hen2hao3', 'wǒ hěn hǎo').ok);
  assert.equal(grade('ni2hao4', 'nǐ hǎo').ok, false);
  assert.equal(grade('ni2', 'nǐ').ok, false);
  assert.equal(grade('ni3hao3', 'nǐ hǎo ma').ok, false);
});

test('все карточки уроков имеют локальную запись и сходятся с числовым пиньинем', () => {
  const root = path.join(__dirname, '..');
  const env = { CN: {} };
  env.window = env;
  for (const source of ['js/data/lessons.js', 'audio/manifest.js']) {
    vm.runInNewContext(fs.readFileSync(path.join(root, source), 'utf8'), env);
  }
  const { audioManifest, allWords } = env.CN;
  assert.equal(allWords.length, 208);
  for (const { hanzi, pinyin } of allWords) {
    const file = audioManifest[hanzi];
    assert.match(file, /^w\d+\.mp3$/);
    assert.ok(fs.statSync(path.join(root, 'audio', file)).size > 0, hanzi);
    const parts = split(pinyin);
    assert.equal(parts.length, [...hanzi].length - Number(['哪儿', '一点儿'].includes(hanzi)), pinyin);
    assert.ok(compare(pinyin, pinyin).ok, pinyin);
    assert.ok(compare(parts.join(''), pinyin).ok, pinyin);
    const digits = parts.map(part => {
      const sets = ['āēīōūǖ', 'áéíóúǘ', 'ǎěǐǒǔǚ', 'àèìòùǜ'];
      const tone = sets.findIndex(set => [...part].some(ch => set.includes(ch))) + 1 || 5;
      const letters = [...part].map(ch => {
        for (const set of sets) if (set.includes(ch)) return 'aeiouv'[set.indexOf(ch)];
        return ch;
      }).join('');
      return letters + tone;
    }).join('');
    assert.ok(grade(digits, pinyin).ok, digits);
    const bad = digits.slice(0, -1) + (digits.endsWith('1') ? 2 : 1);
    assert.equal(grade(bad, pinyin).ok, false, bad);
  }
});
