// Форма заявки: общий компонент Академии web-academy/shared/academy/request-form* (правила: request-form.md там же).
// Сценарий кладёт в папку лендинга копии стилей и скрипта компонента, копию стилей заголовка (section-heading.css)
// со скоупом секции формы и собирает разметку формы в index.html между метками request-form:start и request-form:end.
// Тексты формы — ниже, в FORM.
// Запуск из apps/preview: node trauma-ptsd/request-form-sync.mjs, потом python3 trauma-ptsd/build-tilda.py
// Копии request-form.css, request-form.js и section-heading.css руками не править: правки делаются в общем
// компоненте, потом снова запустить сценарий.
import fs from 'node:fs/promises';
import {renderRequestForm} from '../web-academy/shared/academy/request-form-render.mjs';

const root = new URL('./', import.meta.url);
const shared = new URL('../web-academy/shared/academy/', import.meta.url);
const NBSP = '\u00a0';

const FORM = {
  // Заявка на курс: имя, телефон, Telegram или MAX, ник только при Telegram. Почту не спрашивает.
  // ⚠️ В нативной форме Тильды почта должна быть необязательной, иначе Тильда не примет заявку.
  mode: 'course',
  // Имя нативной формы Тильды на странице (блок T1040, rec1085187776) — то же, что у старой формы
  nativeMarker: 'trauma-therapy',
  // Заголовок, подзаголовок и надпись на кнопке — как в старой форме на живой странице
  heading: `Оставьте заявку, и${NBSP}мы свяжемся с${NBSP}вами`,
  description: `Ответим на${NBSP}все вопросы, поможем определиться с${NBSP}направлением и${NBSP}способом оплаты`,
  submitLabel: 'Отправить заявку',
  // Уходит в form_source вместе с устройством: по нему менеджер видит, с какой страницы заявка
  source: 'ПК «Терапия травмы: ПТСР и кПТСР»',
};

// Стили заголовка формы (section-heading.css) — со скоупом секции формы, чтобы не задеть остальную страницу.
// Правило .academy-page (переменные отступов) становится правилом самой секции. Тот же способ, что
// в request-form-page/build.mjs.
const SCOPE = '.trauma-page .section_lead-form';
const splitSelectors = head => {
  const parts = [];
  let depth = 0, from = 0;
  for (let i = 0; i < head.length; i++) {
    if (head[i] === '(') depth++;
    else if (head[i] === ')') depth--;
    else if (head[i] === ',' && !depth) { parts.push(head.slice(from, i).trim()); from = i + 1; }
  }
  parts.push(head.slice(from).trim());
  return parts.filter(Boolean);
};
const scopeCss = (source, scope) => {
  let result = '';
  let i = 0;
  while (i < source.length) {
    const open = source.indexOf('{', i);
    if (open < 0) break;
    let depth = 1, j = open + 1;
    while (depth && j < source.length) { if (source[j] === '{') depth++; else if (source[j] === '}') depth--; j++; }
    const head = source.slice(i, open).trim();
    const body = source.slice(open + 1, j - 1).trim();
    if (/^@(media|supports)/.test(head)) result += `${head} {\n${scopeCss(body, scope)}}\n`;
    else if (head.startsWith('@')) result += `${head} { ${body} }\n`;
    else result += `${splitSelectors(head).map(sel => (sel === '.academy-page' ? scope : `${scope} ${sel}`)).join(',\n')} { ${body.replace(/\s*\n\s*/g, ' ')} }\n`;
    i = j;
  }
  return result;
};

const note = file => `Копия web-academy/shared/academy/${file}, её кладёт trauma-ptsd/request-form-sync.mjs. Руками не править: правки в общем компоненте, потом снова запустить сценарий.`;
const css = await fs.readFile(new URL('request-form.css', shared), 'utf8');
const js = await fs.readFile(new URL('request-form.js', shared), 'utf8');
const headingSource = (await fs.readFile(new URL('section-heading.css', shared), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
const headingCss = scopeCss(headingSource, SCOPE);
if (/(^|[\s,])\.academy-page\b/m.test(headingCss.split(SCOPE).join(''))) throw new Error('section-heading.css: осталось правило .academy-page без скоупа');
await fs.writeFile(new URL('request-form.css', root), `/* ${note('request-form.css')} */\n${css}`);
await fs.writeFile(new URL('request-form.js', root), `// ${note('request-form.js')}\n${js}`);
await fs.writeFile(new URL('section-heading.css', root), `/* ${note('section-heading.css')} Скоуп ${SCOPE} добавляет сценарий. */\n${headingCss}`);

const form = renderRequestForm(FORM, {id: 'application-form'});
if (/—|&mdash;/.test(form.replace(/<[^>]+>/g, ' '))) throw new Error('В тексте формы длинное тире «—»');
const indexUrl = new URL('index.html', root);
let next = await fs.readFile(indexUrl, 'utf8');
const pattern = /(<!-- request-form:start[^>]*-->)[\s\S]*?(<!-- request-form:end -->)/;
if (!pattern.test(next)) throw new Error('index.html: нет меток request-form:start и request-form:end');
next = next.replace(pattern, (all, start, end) => `${start}\n                ${form}\n                ${end}`);
await fs.writeFile(indexUrl, next);
console.log('форма обновлена: request-form.css, request-form.js, section-heading.css, index.html');
