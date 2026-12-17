// Форма заявки: общий компонент Академии web-academy/shared/academy/request-form* (правила: request-form.md там же).
// Сценарий копирует в папку лендинга стили и скрипт компонента и собирает разметку формы в index.html
// между метками request-form:start и request-form:end. Тексты формы лендинга: ниже, в FORM.
// Запуск из apps/preview: node behavioral-activation/request-form-sync.mjs
// Копии request-form.css и request-form.js руками не править: правки делаются в общем компоненте.
import fs from 'node:fs/promises';
import {renderRequestForm} from '../web-academy/shared/academy/request-form-render.mjs';

const root = new URL('./', import.meta.url);
const shared = new URL('../web-academy/shared/academy/', import.meta.url);

const FORM = {
  mode: 'course',
  // Имя нативной формы Тильды УСЛОВНОЕ: страницы на modern-psy.ru ещё нет. Когда форму заведут в Тильде
  // (поля Name, Phone, messenger-type: telegram и max_messenger, messenger-id), вписать её имя сюда и запустить сценарий.
  nativeMarker: 'behavioral-activation',
  // Курса нет в CMS: на исходной странице точной даты нет, только «старт в феврале, дата уточняется». page.js её не меняет.
  heading: 'Старт в феврале 2027',
  // На исходной странице это текст окна «Задать вопрос менеджеру»: менеджер помогает с условиями участия, оплаты и документов.
  description: 'Оставьте свои данные в форме, и менеджер свяжется с вами в рабочее время. Поможет уточнить условия участия, оплаты и получения документов.',
  submitLabel: 'Оставить заявку',
  source: 'Практическая группа «Поведенческая активация: шаг за шагом»',
};

const note = file => `Копия web-academy/shared/academy/${file}, её кладёт request-form-sync.mjs. Руками не править: правки в общем компоненте, потом снова запустить сценарий.`;
const css = await fs.readFile(new URL('request-form.css', shared), 'utf8');
const js = await fs.readFile(new URL('request-form.js', shared), 'utf8');
await fs.writeFile(new URL('request-form.css', root), `/* ${note('request-form.css')} */\n${css}`);
await fs.writeFile(new URL('request-form.js', root), `// ${note('request-form.js')}\n${js}`);

// Курса пока нет в CMS, поэтому заголовок формы — текст из FORM.heading (метки data-cms нет).
const markup = renderRequestForm(FORM, {id: 'signup-form'});
const indexUrl = new URL('index.html', root);
const index = await fs.readFile(indexUrl, 'utf8');
const pattern = /(<!-- request-form:start[^>]*-->)[\s\S]*?(<!-- request-form:end -->)/;
if (!pattern.test(index)) throw new Error('index.html: нет меток request-form:start и request-form:end');
await fs.writeFile(indexUrl, index.replace(pattern, `$1\n      ${markup}\n      $2`));
console.log('форма заявки обновлена: request-form.css, request-form.js, index.html');
