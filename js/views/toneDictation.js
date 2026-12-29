/* Самопроверка отделена от обычного диктанта. Можно разобрать один урок
   заново и повторять трудные слова, не меняя интервалы повторения. */
CN.views.toneDictation = function ({ id } = {}) {
  const { el } = CN.u, icon = CN.icon;
  const lessons = CN.units.flatMap(unit => unit.lessons);
  const lesson = lessons.find(l => l.id === id) || lessons[0];
  const words = lesson.words.filter(w => CN.audio.hasNative(w.hanzi));
  const wrap = el('div', { class: 'view tone-dictation' });
  const select = el('select', {
    'aria-label': 'Урок', onchange: () => CN.router.go('#/dictation/tones/' + select.value),
  }, lessons.map((item, i) => el('option', { value: item.id, selected: item === lesson }, (i + 1) + '. ' + item.title)));
  const panel = el('div', { class: 'td-panel' });
  const intro = el('div', { class: 'td-heading' }, [
    el('h1', { class: 'view-h' }, 'Тоны на слух'), select,
  ]);
  wrap.append(el('button', { type: 'button', class: 'back-link', onclick: () => CN.router.go('#/home') },
    [icon('arrowLeft'), 'на главную']), intro, panel,
    el('p', { class: 'td-footer' }, 'Тренировка без баллов. Прогресс уроков остаётся прежним.'));
  let round = CN.search.round(words);
  let audio;
  function stop() {
    if (!audio) return;
    audio.pause();
    audio = null;
  }
  window.addEventListener('hashchange', stop, { once: true });
  function begin(queue) {
    stop();
    round = CN.search.round(queue);
    show(true);
  }

  function show(autoplay) {
    stop();
    const word = round.current();
    if (!word) return summary();
    const progress = el('div', { class: 'td-steps', 'aria-hidden': 'true' },
      Array.from({ length: round.total }, (_, i) =>
        el('i', { class: i < round.position() - 1 ? 'past' : i === round.position() - 1 ? 'here' : '' })));
    const note = el('span', { class: 'td-status', role: 'status' });
    const listen = el('button', { class: 'btn td-play', type: 'button', onclick: () => play(false) },
      [icon('speaker'), 'Слушать']);
    const slow = el('button', { class: 'btn td-slow', type: 'button', 'aria-label': 'Слушать медленно', onclick: () => play(true) }, '0,7×');
    const prompt = el('div', { class: 'td-prompt' }, [
      el('div', { class: 'td-listen-mark', 'aria-hidden': 'true' }, icon('ear', 72)),
      el('p', {}, 'Как звучит слово?'),
    ]);
    const left = el('section', { class: 'td-sound' }, [
      el('div', { class: 'td-position' }, [
        el('span', {}, 'Слово ' + round.position() + ' из ' + round.total), progress,
      ]),
      prompt,
      el('div', { class: 'td-listen' }, [listen, slow]), note,
    ]);

    // Для этой тренировки используем только один и тот же MP3 на обеих
    // скоростях. Ошибка загрузки не должна засчитываться как неверный ответ.
    function play(slower) {
      stop();
      note.textContent = '';
      const clip = new Audio('audio/' + CN.audioManifest[word.hanzi.trim()]);
      audio = clip;
      clip.playbackRate = slower ? 0.7 : 1;
      clip.preservesPitch = true;
      const button = slower ? slow : listen;
      const clear = () => {
        if (clip !== audio) return;
        listen.classList.remove('playing');
        slow.classList.remove('playing');
      };
      clear();
      clip.onplaying = () => { if (clip === audio) button.classList.add('playing'); };
      clip.onended = clear;
      clip.play().catch(error => {
        if (clip !== audio) return;
        clear();
        note.textContent = error.name === 'NotAllowedError' ? 'Нажми «Слушать».' : 'Запись недоступна. Проверь соединение и нажми «Слушать».';
      });
    }

    const input = el('input', { type: 'text', class: 'td-answer', id: 'td-answer', placeholder: 'Например, ma3',
      lang: 'en', maxlength: 60, autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false' });
    const check = el('button', { type: 'submit', class: 'btn td-check', disabled: true }, 'Проверить');
    const skip = el('button', { type: 'button', class: 'td-skip', onclick: () => answer(true) }, 'Показать ответ');
    const keys = el('div', { class: 'td-keys', role: 'group', 'aria-label': 'Вставить тон' },
      CN.tones.map(({ num, sample }) => el('button', {
        type: 'button', 'aria-label': 'Тон ' + num, onclick() {
          const start = input.selectionStart, end = input.selectionEnd;
          const replace = start === end && /[0-5]/.test(input.value[start - 1] || '');
          input.setRangeText(String(num), replace ? start - 1 : start, end, 'end');
          input.focus();
          validate();
        },
      }, [el('b', {}, sample), el('small', {}, String(num))])));
    const validate = () => { check.disabled = !input.value.trim(); };
    input.addEventListener('input', validate);
    const form = el('form', { class: 'td-work' }, [
      el('label', { for: 'td-answer', class: 'td-question' }, 'Запиши пиньинь'),
      el('p', { class: 'td-guide' }, 'Ставь цифру после слога или пиши со знаком тона. Для нейтрального подойдут 5, 0 или слог без знака.'),
      input, keys,
      el('div', { class: 'td-actions' }, [check, skip]),
    ]);
    form.addEventListener('submit', event => { event.preventDefault(); if (!check.disabled) answer(false); });
    panel.replaceChildren(left, form);
    if (autoplay) {
      play(false);
      if (matchMedia('(pointer: fine)').matches) input.focus({ preventScroll: true });
    }

    function answer(skipped) {
      if (!form.isConnected) return;
      const result = CN.toneDictation.grade(skipped ? '' : input.value, word.pinyin);
      const ok = !skipped && result.ok;
      round.rate(ok);
      prompt.replaceChildren(
        el('div', { class: 'td-hanzi', lang: 'zh-CN' }, Array.from(word.hanzi, ch =>
          el('span', { class: 'zi-grid' }, el('b', {}, ch)))),
        el('strong', {}, word.pinyin), el('p', {}, word.ru));
      const next = el('button', { class: 'btn td-check', type: 'button', onclick: () => show(true) },
        round.current() ? 'Дальше' : 'Итоги');
      const verdict = skipped ? 'Разбор слова' : ok ? 'Всё верно' : 'Сверь слоги';
      const review = el('section', { class: 'td-work td-review', 'aria-live': 'polite' }, [
        el('h2', { class: 'td-question' }, verdict),
        !skipped ? el('p', { class: 'td-guide' }, ['Твой ответ · ', el('strong', {}, input.value.trim())]) : null,
        el('div', { class: 'td-parts' }, result.rows.map(row => {
          const bad = !skipped && row.issue;
          const tone = CN.tones[row.tone - 1];
          return el('div', { class: 'td-part' + (bad ? ' revise' : '') }, [
            el('span', {}, [!skipped ? icon(bad ? 'close' : 'check', 17) : null, bad || 'Тон ' + tone.num]),
            el('div', { class: 'td-syllable' }, [el('strong', {}, row.expected), CN.toneCurve(tone.contour)]),
            el('small', {}, tone.desc.split('.')[0]),
          ]);
        })),
        result.extra ? el('p', { class: 'td-guide' }, 'Лишняя часть · ' + result.extra) : null,
        result.spoken ? el('p', { class: 'td-guide' }, [
          'Из двух третьих тонов первый звучит как второй. Подойдёт и ', el('strong', {}, result.spoken), '.',
        ]) : null,
        el('div', { class: 'td-actions' }, [next]),
      ]);
      form.replaceWith(review);
      next.focus({ preventScroll: true });
    }
  }

  function summary() {
    const missed = round.missed();
    const back = el('button', { class: 'btn td-check', onclick: () => begin(missed.length ? missed : words) },
      missed.length ? 'Повторить сложные' : 'Ещё раз');
    panel.replaceChildren(
      el('section', { class: 'td-sound td-score' }, [
        el('p', {}, 'Верных ответов'), el('strong', {}, (round.total - missed.length) + ' / ' + round.total),
      ]),
      el('div', { class: 'td-work' }, [
        el('h2', { class: 'td-question' }, missed.length ? 'Ещё раз на слух' : 'Все слова разобраны'),
        ...missed.map(w => el('p', { class: 'td-missed' }, [el('strong', { lang:'zh-CN' }, w.hanzi), w.pinyin])),
        el('div', { class: 'td-actions' }, [back,
          el('button', { type: 'button', class: 'td-skip', onclick: () => CN.router.go('#/home') }, 'На главную')]),
      ]));
    back.focus({ preventScroll: true });
  }

  if (words.length) show(false);
  else panel.append(el('p', { class: 'td-work' }, 'В этом уроке нет записей. Выбери другой урок.'));
  return wrap;
};
