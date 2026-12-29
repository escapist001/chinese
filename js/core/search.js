/* Поиск не требует клавиатуры с тонами; ü остаётся отдельной гласной от u. */
(function (root) {
  function pinyinKey(value) {
    const text = String(value).trim().toLowerCase().replace(/u:/g, 'v').normalize('NFD');
    if (!/^[a-z0-5\s'’\u0300-\u036f]+$/.test(text)) return '';
    return text.replace(/u\u0308/g, 'v').replace(/[\u0300-\u036f]/g, '')
      .replace(/[0-5\s'’]/g, '');
  }

  function search(words, query) {
    const text = String(query).normalize('NFKC').trim().toLowerCase();
    if (!text) return words.slice();
    const pinyin = pinyinKey(text);
    const russian = text.replace(/ё/g, 'е');
    return words.filter(word => word.hanzi.includes(text)
      || word.ru.toLowerCase().replace(/ё/g, 'е').includes(russian)
      || (pinyin && pinyinKey(word.pinyin).includes(pinyin)));
  }

  function round(words) {
    const queue = words.slice();
    const missed = [];
    let index = 0;
    return {
      total: queue.length,
      position: () => index + 1,
      current: () => queue[index],
      missed: () => missed.slice(),
      rate(known) {
        if (index >= queue.length) return;
        if (!known) missed.push(queue[index]);
        index++;
      },
    };
  }

  const api = { pinyinKey, search, round };
  root.CN = root.CN || {};
  root.CN.search = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
