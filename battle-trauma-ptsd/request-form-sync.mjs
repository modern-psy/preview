// Форма заявки: общий компонент Академии web-academy/shared/academy/request-form* (правила: request-form.md там же).
// Сценарий копирует в папку лендинга стили и скрипт компонента и собирает разметку формы в index.html
// между метками request-form:start и request-form:end. Тексты формы — ниже, в FORM.
// Запуск из apps/preview: node battle-trauma-ptsd/request-form-sync.mjs
// Копии request-form.css и request-form.js руками не править: правки делаются в общем компоненте.
import fs from 'node:fs/promises';
import {renderRequestForm} from '../web-academy/shared/academy/request-form-render.mjs';

const root = new URL('./', import.meta.url);
const shared = new URL('../web-academy/shared/academy/', import.meta.url);

// Имя нативной формы Тильды — то же, что у формы на старой странице (блок rec2383102831 на modern-psy.ru).
// ⚠️ Имя «womens-care» похоже на остаток со страницы «Женское здоровье»: заявки уходят туда же, куда уходили
// со старой версии страницы. Если Дарья заведёт для курса свою форму, поменять имя здесь и запустить сценарий.
const NATIVE_MARKER = 'womens-care';

// Дата старта — со старой страницы. Скрипт страницы (page.js) заменит её датой из CMS, когда там появится будущий поток.
const FORM = {
  mode: 'course',
  nativeMarker: NATIVE_MARKER,
  heading: 'Занятия начнутся 23\u00a0августа 2027',
  description: 'Оставьте свои данные в форме, и мы свяжемся с вами. Ответим на все вопросы, поможем определиться с направлением и способом оплаты.',
  submitLabel: 'Оставить заявку',
  source: 'ПК «Военная травма и ПТСР: работа с ветеранами и их близкими»',
};

const note = file => `Копия web-academy/shared/academy/${file}, её кладёт request-form-sync.mjs. Руками не править: правки в общем компоненте, потом снова запустить сценарий.`;
const css = await fs.readFile(new URL('request-form.css', shared), 'utf8');
const js = await fs.readFile(new URL('request-form.js', shared), 'utf8');
await fs.writeFile(new URL('request-form.css', root), `/* ${note('request-form.css')} */\n${css}`);
await fs.writeFile(new URL('request-form.js', root), `// ${note('request-form.js')}\n${js}`);

const indexUrl = new URL('index.html', root);
let next = await fs.readFile(indexUrl, 'utf8');
const pattern = /(<!-- request-form:start[^>]*-->)[\s\S]*?(<!-- request-form:end -->)/;
if (!pattern.test(next)) throw new Error('index.html: нет меток request-form:start и request-form:end');
next = next.replace(pattern, (all, start, end) => `${start}\n      ${renderRequestForm(FORM, {id: 'signup-form'})}\n      ${end}`);
await fs.writeFile(indexUrl, next);
console.log('форма обновлена: request-form.css, request-form.js, index.html');
