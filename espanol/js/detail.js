// Экран одной фразы: разбор по словам, голос носителя, живой пример, видео.
import * as store from './store.js';
import { splitPhrase } from './translit.js';
import { itemById, topicById, nativeFor, gloss, youglishURL } from './content.js';
import {
  view, esc, phraseHTML, trHTML, soundBtn, slowBtn, clipBtn, backLink, extraHTML, toast, go, say, ICON_PLUS, ICON_CHECK,
} from './ui.js';

// Фраза, где каждое слово можно нажать и увидеть перевод.
export function tappableHTML(es) {
  return splitPhrase(es)
    .map((p) => {
      if ('text' in p) return esc(p.text);
      const inner = p.syllables.map((s, i) => (i === p.stress ? `<span class="st">${esc(s)}</span>` : esc(s))).join('');
      return `<button type="button" class="wbtn" data-word="${esc(p.word)}">${inner}</button>`;
    })
    .join('');
}

export function glossBubble(word) {
  const g = gloss(word);
  return `<p class="gloss" role="status"><strong lang="es">${esc(word)}</strong> — ${g ? esc(g) : 'перевода этого слова пока нет в словаре'}</p>`;
}

// Нажатие на слово: показать перевод и произнести.
export function handleWordTap(e, container) {
  const w = e.target.closest('[data-word]');
  if (!w) return false;
  container.querySelectorAll('.wbtn.on').forEach((b) => b.classList.remove('on'));
  w.classList.add('on');
  const slot = container.querySelector('.gloss-slot');
  if (slot) slot.innerHTML = glossBubble(w.dataset.word);
  say(w.dataset.word, null, undefined, true);
  return true;
}

export function examplesHTML(it) {
  const nat = nativeFor(it.id);
  if (!nat.x) return '';
  const x = nat.x;
  return `<section class="native-ex">
      <h2>Как говорят носители</h2>
      <div class="ex-card">
        <p class="ex-es" lang="es">${tappableHTML(x.es)}</p>
        <p class="ex-ru">${esc(x.ru)}</p>
        <div class="ex-foot">${clipBtn(x.f, 'Послушать')}<span class="by">Голос: ${esc(x.u)}, Tatoeba</span></div>
      </div>
    </section>`;
}

export function detailView(id) {
  const it = itemById(id);
  if (!it) return go('#/');
  const topic = it.topic ? topicById(it.topic) : null;
  const back = topic ? `#/t/${topic.id}` : '#/mine';
  const nat = nativeFor(it.id);
  const mine = store.hasMine(it.es);

  view.innerHTML = `
    ${backLink(back, topic ? topic.es : 'Мои слова')}
    <article class="detail">
      <p class="detail-es" lang="es">${tappableHTML(it.es)}</p>
      <div class="gloss-slot"><p class="hint">Нажми на слово, чтобы увидеть перевод</p></div>
      <p class="tr">${trHTML(it)}</p>
      <p class="detail-ru">${esc(it.ru)}</p>
      ${extraHTML(it)}
      <div class="detail-sound">
        ${soundBtn(it.es, 'big')}
        ${slowBtn(it.es)}
        ${nat.n ? clipBtn(nat.n.f) : ''}
      </div>
      ${nat.n ? `<p class="by">Голос носителя: ${esc(nat.n.u)}, ${nat.n.s === 'tatoeba' ? 'Tatoeba' : 'Lingua Libre'}</p>` : ''}
    </article>
    ${examplesHTML(it)}
    <a class="video-link" href="${youglishURL(it.es)}" target="_blank" rel="noopener">
      <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="4"/><path class="fill" d="M10 9.2v5.6l4.8-2.8z"/></svg>
      <span><strong>Видео: как это говорят люди</strong><span>Ролики с YouTube, где звучит эта фраза. Нужен интернет</span></span>
    </a>
    ${
      it.id.startsWith('mine-')
        ? ''
        : mine
          ? `<p class="added big">${ICON_CHECK}В моих словах</p>`
          : `<button type="button" class="btn wide" data-act="add">${ICON_PLUS}Добавить в мои слова</button>`
    }`;

  say(it.es, view.querySelector('.detail .snd'), undefined, true);

  view.onclick = (e) => {
    if (handleWordTap(e, view.querySelector('.detail')) ) return;
    const exWord = e.target.closest('.native-ex [data-word]');
    if (exWord) {
      say(exWord.dataset.word, null, undefined, true);
      toast(`${exWord.dataset.word} — ${gloss(exWord.dataset.word) || 'нет в словаре'}`);
      return;
    }
    if (e.target.closest('[data-act=add]')) {
      const extra = {};
      ['spain', 'note', 'tr'].forEach((k) => it[k] && (extra[k] = it[k]));
      store.addMine(it.es, it.ru, extra);
      toast(`Добавлено в мои слова: ${it.es}`);
      detailView(id);
    }
  };
}
