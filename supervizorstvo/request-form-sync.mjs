// Формы заявки: общий компонент Академии web-academy/shared/academy/request-form* (правила: request-form.md там же).
// Сценарий копирует в папку лендинга стили и скрипт компонента и собирает разметку двух форм в index.html:
// после блока резюме (между метками request-form-mid:start и :end) и перед вопросами (request-form:start и :end).
// Тексты форм — ниже, в FORM и MID_FORM.
// Запуск из apps/preview: node supervizorstvo/request-form-sync.mjs
// Копии request-form.css и request-form.js руками не править: правки делаются в общем компоненте.
import fs from 'node:fs/promises';
import {renderRequestForm} from '../web-academy/shared/academy/request-form-render.mjs';

const root = new URL('./', import.meta.url);
const shared = new URL('../web-academy/shared/academy/', import.meta.url);

// Имя нативной формы Тильды (назвала Дарья 16.12.2026, страница 477754009).
// Обе формы на странице отправляют заявку через одну и ту же нативную форму.
const NATIVE_MARKER = 'supervision';
const SOURCE = 'ПП «Супервизорская практика»';
const DESCRIPTION = 'Оставьте свои данные в форме, и мы свяжемся с вами в рабочее время. Ответим на все вопросы и поможем определиться со способом оплаты.';

// Форма перед вопросами. Дата старта здесь запасная: page.js подставит дату из CMS.
const FORM = {
  mode: 'course',
  nativeMarker: NATIVE_MARKER,
  heading: 'Занятия начнутся 14 апреля',
  description: DESCRIPTION,
  submitLabel: 'Оставить заявку',
  source: SOURCE,
};

// Форма после блока резюме (просьба Дарьи в ТЗ: «здесь добавить форму на оставление заявки»).
const MID_FORM = {
  mode: 'course',
  nativeMarker: NATIVE_MARKER,
  heading: 'Оставьте заявку на курс',
  description: DESCRIPTION,
  submitLabel: 'Оставить заявку',
  source: SOURCE,
};

const note = file => `Копия web-academy/shared/academy/${file}, её кладёт request-form-sync.mjs. Руками не править: правки в общем компоненте, потом снова запустить сценарий.`;
const css = await fs.readFile(new URL('request-form.css', shared), 'utf8');
const js = await fs.readFile(new URL('request-form.js', shared), 'utf8');
await fs.writeFile(new URL('request-form.css', root), `/* ${note('request-form.css')} */\n${css}`);
await fs.writeFile(new URL('request-form.js', root), `// ${note('request-form.js')}\n${js}`);

const indexUrl = new URL('index.html', root);
let next = await fs.readFile(indexUrl, 'utf8');
const put = (name, markup) => {
  const pattern = new RegExp(`(<!-- ${name}:start[^>]*-->)[\\s\\S]*?(<!-- ${name}:end -->)`);
  if (!pattern.test(next)) throw new Error(`index.html: нет меток ${name}:start и ${name}:end`);
  next = next.replace(pattern, (all, start, end) => `${start}\n      ${markup}\n      ${end}`);
};
// Заголовок формы («Занятия начнутся …») page.js берёт из CMS по метке data-cms="enrollment-start".
const signupMarkup = renderRequestForm(FORM, {id: 'signup-form'})
  .replace('id="signup-form-heading"', 'id="signup-form-heading" data-cms="enrollment-start"');
if (!signupMarkup.includes('data-cms="enrollment-start"')) throw new Error('не нашёлся заголовок формы для метки data-cms');
put('request-form', signupMarkup);
put('request-form-mid', renderRequestForm(MID_FORM, {id: 'request-form'}));
await fs.writeFile(indexUrl, next);
console.log('формы обновлены: request-form.css, request-form.js, index.html (две формы заявки на курс)');
