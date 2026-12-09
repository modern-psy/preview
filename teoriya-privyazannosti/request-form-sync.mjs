// Форма заявки: общий компонент Академии web-academy/shared/academy/request-form* (правила: request-form.md там же).
// Сценарий копирует в папку лендинга стили и скрипт компонента и собирает разметку формы в index.html
// между метками request-form:start и request-form:end. Тексты формы лендинга: ниже, в FORM.
// Запуск из apps/preview: node teoriya-privyazannosti/request-form-sync.mjs
// Копии request-form.css и request-form.js руками не править: правки делаются в общем компоненте.
import fs from 'node:fs/promises';
import {renderRequestForm} from '../web-academy/shared/academy/request-form-render.mjs';

const root = new URL('./', import.meta.url);
const shared = new URL('../web-academy/shared/academy/', import.meta.url);

const FORM = {
  mode: 'course',
  // 🟢 Имя нативной формы Тильды пока условное: страницы в Тильде ещё нет. Когда её заведут, вписать сюда
  // имя настоящей формы (поля Name, Phone, messenger-type, messenger-id) и запустить сценарий заново.
  nativeMarker: 'attachment-theory',
  // Заголовок, пока CMS не ответила: старт 6 апреля из ТЗ Дарьи 03.12.2026 (курса в CMS ещё нет).
  heading: 'Занятия начнутся 6 апреля',
  description: 'Оставьте свои данные в форме, и мы свяжемся с вами в рабочее время. Ответим на вопросы о программе, документах и оплате.',
  submitLabel: 'Оставить заявку',
  source: 'ПК «Современная теория привязанности»',
};

// Вторая, промежуточная форма: сразу после блока «Итоговая работа» (просьба Дарьи 08.12.2026, как белая форма на /ifs
// после блока 6). Заявка уходит в ту же нативную форму Тильды и с тем же источником, отличаются только тексты.
// Заголовок свой и из CMS не обновляется. 🟢 Тексты написаны при вёрстке, сверить с Дарьей.
// В строках ниже   — неразрывный пробел после коротких слов, в разметке он станет &nbsp;
const RESULT_FORM = {
  ...FORM,
  heading: 'Уже есть случай, который хочется разобрать?',
  description: 'Оставьте контакты: менеджер расскажет о программе и итоговой работе, ответит на вопросы о старте и оплате.',
};

const note = file =>`Копия web-academy/shared/academy/${file}, её кладёт request-form-sync.mjs. Руками не править: правки в общем компоненте, потом снова запустить сценарий.`;
const css = await fs.readFile(new URL('request-form.css', shared), 'utf8');
const js = await fs.readFile(new URL('request-form.js', shared), 'utf8');
await fs.writeFile(new URL('request-form.css', root), `/* ${note('request-form.css')} */\n${css}`);
await fs.writeFile(new URL('request-form.js', root), `// ${note('request-form.js')}\n${js}`);

// Заголовок формы («Занятия начнутся …») page.js возьмёт из CMS по метке data-cms="enrollment-start", когда курс там появится
const markup = renderRequestForm(FORM, {id: 'signup-form'})
  .replace('id="signup-form-heading"', 'id="signup-form-heading" data-cms="enrollment-start"');
if (!markup.includes('data-cms="enrollment-start"')) throw new Error('не нашёлся заголовок формы для метки data-cms');
const indexUrl = new URL('index.html', root);
const index = await fs.readFile(indexUrl, 'utf8');
const pattern = /(<!-- request-form:start[^>]*-->)[\s\S]*?(<!-- request-form:end -->)/;
if (!pattern.test(index)) throw new Error('index.html: нет меток request-form:start и request-form:end');
// Промежуточная форма стоит между своими метками request-form-result:start и request-form-result:end
const resultMarkup = renderRequestForm(RESULT_FORM, {id: 'result-form'});
const resultPattern = /(<!-- request-form-result:start[^>]*-->)[\s\S]*?(<!-- request-form-result:end -->)/;
if (!resultPattern.test(index)) throw new Error('index.html: нет меток request-form-result:start и request-form-result:end');
await fs.writeFile(indexUrl, index
  .replace(pattern, `$1\n      ${markup}\n      $2`)
  .replace(resultPattern, `$1\n      ${resultMarkup}\n      $2`));
console.log('формы обновлены: request-form.css, request-form.js, index.html (signup-form и result-form)');
