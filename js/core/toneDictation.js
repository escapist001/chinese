/* Границы слогов в слитных словах курса. В учебной записи они не всегда
   совпадают с числом иероглифов: например, в yìdiǎnr два слога. */
(function (root) {
  const joined = `
    zǎo-shang wǎn-shang zài-jiàn míng-tiān xiè-xie kè-qi duì-bu-qǐ guān-xi qǐng-wèn wèn-tí
    shén-me míng-zi rèn-shi gāo-xìng wǒ-men nǐ-men tā-men bà-ba mā-ma gē-ge jiě-jie dì-di mèi-mei
    zhōng-guó é-luó-sī měi-guó zhōng-wén yīng-wén xīng-qī xīng-qī-yī xīng-qī-sān xīng-qī-wǔ xīng-qī-rì
    jīn-tiān zuó-tiān xiàn-zài shàng-wǔ xià-wǔ xué-xí gōng-zuò xǐ-huan péng-you yīn-yuè diàn-yǐng
    mǐ-fàn miàn-tiáo kā-fēi píng-guǒ jī-dàn hǎo-chī hóng-sè lán-sè bái-sè hēi-sè lǜ-sè huáng-sè yán-sè
    duō-shao zhè-ge nà-ge pián-yi zěn-me wèi-shén-me shāng-diàn fàn-diàn yī-yuàn yī-shēng xué-xiào
    běi-jīng chū-zū-chē fēi-jī huǒ-chē-zhàn qián-miàn hòu-miàn bēi-zi zhuō-zi yǐ-zi diàn-nǎo diàn-shì
    dōng-xi yī-fu shuǐ-guǒ kàn-jiàn hàn-yǔ shuì-jiào shuō-huà diàn-huà ér-zi xiān-sheng xiǎo-jiě
    tóng-xué lǎo-shī xué-sheng piào-liang tiān-qì zěn-me-yàng yì-diǎnr méi-yǒu zhōng-wǔ shí-hou fēn-zhōng
  `.trim().split(/\s+/);
  const breaks = new Map(joined.map(key => [key.replaceAll('-', ''), key.split('-')]));
  const marks = ['\u0304', '\u0301', '\u030c', '\u0300'];
  const normalize = value => String(value).trim().toLowerCase().replace(/u:|v/g, 'ü').normalize('NFC');
  const split = value => normalize(value).split(/[\s'’]+/).filter(Boolean).flatMap(word => breaks.get(word) || [word]);

  function read(value) {
    const digits = value.match(/[0-5]$/);
    const letters = value.replace(/[0-5]$/, '').normalize('NFD');
    const accents = Array.from(letters).filter(c => marks.includes(c));
    const base = letters.replace(/[\u0300\u0301\u0304\u030c]/g, '').normalize('NFC');
    const tone = accents.length ? marks.indexOf(accents[0]) + 1 : Number(digits?.[0]) || 5;
    const valid = /^[a-zü]+$/.test(base) && accents.length <= 1 && (!accents.length || !digits);
    return { base, tone, valid, marked: accents.length > 0, explicit: Boolean(digits || accents.length) };
  }

  function compare(answer, pinyin) {
    const target = split(pinyin);
    // Явные границы пользователя важнее длины образца. В слитной записи
    // без цифр известно, сколько букв ждать от каждого эталонного слога.
    const normalized = normalize(answer).replace(/([a-zü])([0-5])r$/, '$1r$2');
    const groups = normalized.replace(/([0-5])/g, '$1 ').split(/[\s'’]+/).filter(Boolean);
    const entered = [];
    for (let i = 0; i < groups.length; i++) {
      let text = groups[i];
      while (target.length - entered.length > groups.length - i) {
        const length = target[entered.length].length;
        if (text.replace(/[0-5]$/, '').length <= length) break;
        entered.push(text.slice(0, length));
        text = text.slice(length);
      }
      entered.push(text);
    }
    const rows = target.map((expected, i) => {
      const actual = entered[i] || '';
      const wanted = read(expected), got = read(actual);
      let issue = '';
      if (!actual) issue = 'Нет слога';
      else if (!got.valid) issue = 'Проверь запись';
      else if (got.base !== wanted.base) issue = 'Другие буквы';
      else if (got.tone !== wanted.tone) issue = got.explicit ? 'Тон ' + got.tone + ' → ' + wanted.tone : 'Нужен тон ' + wanted.tone;
      else if (got.marked && actual !== expected) issue = 'Перенеси знак';
      return { expected, actual, tone: wanted.tone, issue };
    });
    const extra = entered.slice(target.length).join(' ');
    return { rows, extra, ok: !extra && rows.every(row => !row.issue) };
  }

  // В диктанте можно услышать второй тон перед третьим. Для пар
  // принимаем и запись урока, и произнесённый вариант из раздела фонетики.
  function grade(answer, pinyin) {
    const written = compare(answer, pinyin);
    const syllables = split(pinyin);
    const spoken = syllables.map((word, i) => {
      if (read(word).tone !== 3 || !syllables[i + 1] || read(syllables[i + 1]).tone !== 3) return word;
      return word.normalize('NFD').replace('\u030c', '\u0301').normalize('NFC');
    });
    const differs = spoken.some((s, i) => s !== syllables[i]);
    if (!differs) return written;
    const variants = [spoken];
    if (syllables.length === 3 && spoken[0] !== syllables[0] && spoken[1] !== syllables[1]) {
      variants.push([syllables[0], spoken[1], spoken[2]]);
    }
    let best = written;
    const errors = result => result.rows.filter(row => row.issue).length;
    for (const variant of variants) {
      const alternative = compare(answer, variant.join(' '));
      if (errors(alternative) < errors(best)) best = alternative;
    }
    return { ...best, spoken: (best === written ? spoken : best.rows.map(row => row.expected)).join(' ') };
  }

  const api = { compare, split, grade };
  root.CN = root.CN || {};
  root.CN.toneDictation = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
