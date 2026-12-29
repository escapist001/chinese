const test = require('node:test');
const assert = require('node:assert/strict');
const { search, pinyinKey } = require('../js/core/search.js');
const words = [
  { hanzi: '你好', pinyin: 'nǐ hǎo', ru: 'привет' },
  { hanzi: '女儿', pinyin: 'nǚ ér', ru: 'дочь' },
  { hanzi: '努', pinyin: 'nǔ', ru: 'прилагать усилия' },
  { hanzi: '谢谢', pinyin: 'xièxie', ru: 'спасибо' },
];

test('поиск понимает тоны, цифры и пробелы', () => {
  for (const query of ['ni hao', 'NI3 HAO3', 'ni3hao3', 'nǐ hǎo']) {
    assert.deepEqual(search(words, query), [words[0]]);
  }
});
test('ü, u: и v совпадают, но обычное u остаётся отдельным', () => {
  for (const query of ['nv3', 'nǚ', 'nu:3']) assert.deepEqual(search(words, query), [words[1]]);
  assert.deepEqual(search(words, 'nu3'), [words[2]]);
});
test('нейтральный тон и типографский апостроф не мешают поиску', () => {
  assert.deepEqual(search(words, 'xie4xie5'), [words[3]]);
  assert.equal(pinyinKey('Xi’an'), 'xian');
});
test('иероглифы и перевод работают независимо от пиньиня', () => {
  assert.deepEqual(search(words, '女'), [words[1]]);
  assert.deepEqual(search(words, 'СПАСИБО'), [words[3]]);
  assert.deepEqual(search(words, 'несуществующее слово'), []);
});
test('одни цифры не превращаются в пустой фильтр', () => {
  assert.deepEqual(search(words, '123'), []);
  assert.deepEqual(search(words, 'ni6'), []);
});
test('пустой поиск возвращает весь словарь без ограничения 120 слов', () => {
  const large = Array.from({ length: 150 }, (_, i) => ({ ...words[0], id: i }));
  assert.equal(search(large, ' ').length, 150);
  assert.notEqual(search(large, ''), large);
});
test('повторяем только забытые слова, не меняя словарь', () => {
  const { round } = require('../js/core/search.js');
  const source = Object.freeze(words.slice(0, 3));
  const game = round(source);
  assert.equal(game.total, 3);
  assert.equal(game.current(), source[0]);
  game.rate(true);
  game.rate(false);
  game.rate(true);
  game.rate(false);
  assert.equal(game.current(), undefined);
  assert.deepEqual(game.missed(), [source[1]]);
  const retry = round(game.missed());
  retry.rate(true);
  assert.deepEqual(retry.missed(), []);
  assert.equal(source.length, 3);
});
