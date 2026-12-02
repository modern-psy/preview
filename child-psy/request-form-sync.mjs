// Форма заявки: общий компонент Академии web-academy/shared/academy/request-form* (правила: request-form.md там же).
// Сценарий копирует в папку лендинга стили и скрипт компонента и собирает разметку формы в index.html
// между метками request-form:start и request-form:end. Тексты формы лендинга: ниже, в FORM.
// Запуск из apps/preview: node child-psy/request-form-sync.mjs
// Копии request-form.css и request-form.js руками не править: правки делаются в общем компоненте.
import fs from 'node:fs/promises';
import {renderRequestForm} from '../web-academy/shared/academy/request-form-render.mjs';

const root = new URL('./', import.meta.url);
const shared = new URL('../web-academy/shared/academy/', import.meta.url);

const FORM = {
  mode: 'course',
  // имя нативной формы Тильды, которая уже стоит на modern-psy.ru/child-psy (tildaspec-formname child-psy)
  nativeMarker: 'child-psy',
  heading: 'Запишитесь на обучение', // даты стартов — плитками под заголовком, см. STARTS ниже
  description: 'Оставьте заявку, и мы свяжемся с вами. Ответим на все вопросы, поможем определиться с направлением и способом оплаты',
  submitLabel: 'Оставить заявку',
  source: 'ПП «Детская психология»',
};

const note = file => `Копия web-academy/shared/academy/${file}, её кладёт request-form-sync.mjs. Руками не править: правки в общем компоненте, потом снова запустить сценарий.`;
const css = await fs.readFile(new URL('request-form.css', shared), 'utf8');
const js = await fs.readFile(new URL('request-form.js', shared), 'utf8');
await fs.writeFile(new URL('request-form.css', root), `/* ${note('request-form.css')} */\n${css}`);
await fs.writeFile(new URL('request-form.js', root), `// ${note('request-form.js')}\n${js}`);

// Два старта плитками под заголовком формы (просьба Дарьи 02.12.2026): как плитки первого экрана, только меньше
// и без ссылок. Даты — запасной текст: page.js пишет свежие из CMS по тем же меткам, что и в первом экране
// (start-zero, start-date). Плитка «С нуля» прячется вместе с остальными кусками data-stream="zero",
// если в CMS нет открытого потока «с нуля». Подписи плиток можно править здесь.
const NB = '&nbsp;';
const STARTS = `<ul class="child-psy-signup_starts" aria-label="Старты обучения">`
  + `<li class="child-psy-signup_start" data-stream="zero"><span class="body-text_component is-caption">С${NB}нуля</span><span class="content-heading_component is-compact" data-cms="start-zero">9${NB}декабря</span></li>`
  + `<li class="child-psy-signup_start"><span class="body-text_component is-caption">Для${NB}психологов</span><span class="content-heading_component is-compact" data-cms="start-date">25${NB}марта</span></li>`
  + `</ul>`;
const markup = renderRequestForm(FORM, {id: 'signup-form'})
  .replace(/(<h2[^>]*id="signup-form-heading"[^>]*>[\s\S]*?<\/h2>)/, `$1${STARTS}`);
if (!markup.includes('child-psy-signup_starts')) throw new Error('не нашёлся заголовок формы, плитки стартов не вставлены');
const indexUrl = new URL('index.html', root);
const index = await fs.readFile(indexUrl, 'utf8');
const pattern = /(<!-- request-form:start[^>]*-->)[\s\S]*?(<!-- request-form:end -->)/;
if (!pattern.test(index)) throw new Error('index.html: нет меток request-form:start и request-form:end');
await fs.writeFile(indexUrl, index.replace(pattern, `$1\n      ${markup}\n      $2`));
console.log('форма заявки обновлена: request-form.css, request-form.js, index.html');
