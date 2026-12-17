// Блок цены из CMS: стандартный блок генератора /pricing (apps/preview/pricing/src, есть только локально).
// Сценарий берёт свежие цены курса battle-trauma-ptsd из CMS и вставляет в index.html:
//   • сам блок (стили, запасная разметка со снимком цен, скрипт) между метками price:start и price:end;
//   • микроразметку курса между метками price-ld:start и price-ld:end. Блок цены сам переписывает в ней
//     потоки и цены при каждой загрузке свежих цен.
// Раскладка academy, как на /rpp: контейнер 1520 px, колонка 10 из 12, фон страницы #f5f5f5, якорь #price.
// Сверху отступа нет (его даёт секция «Почему выбирают нас» над блоком), снизу — как у секций v1.
// Боковые поля раскладки academy (16, 24, 4,76 % ширины экрана) совпадают с полями секций лендинга.
// «Гибкие условия оплаты» внутри блока: отдельной секции условий на странице больше нет.
// Пункты «Что входит» и преподаватели — в настройках страницы PAGES['battle-trauma-ptsd']
// в apps/preview/pricing/src/tilda-block.js. Преподаватели для разметки — как на лендинге, не из CMS.
// Ссылку на Google Fonts из блока убираем: шрифт Wix Madefor на странице уже есть из общих стилей v1,
// а page.css переключает блок на него.
// ⛔ Код блока руками не править: только пересобрать этим скриптом.
// Запуск из apps/preview: node battle-trauma-ptsd/price-sync.mjs, потом node battle-trauma-ptsd/build-tilda.mjs
import fs from 'node:fs/promises';
import vm from 'node:vm';

const root = new URL('./', import.meta.url);
const pricing = new URL('../pricing/src/', import.meta.url);
const read = name => fs.readFile(new URL(name, pricing), 'utf8');
const [css, js, tilda] = await Promise.all(['price-auto.css', 'price-auto.js', 'tilda-block.js'].map(read));

const sandbox = {console, Intl, Date, Math, JSON, String, Number, Array, Object, isNaN};
sandbox.globalThis = sandbox;
vm.runInNewContext(js, sandbox);
vm.runInNewContext(tilda, sandbox);
const T = sandbox.PriceAutoTilda;

const SLUG = 'battle-trauma-ptsd';
const response = await fetch(`${T.API}/api/public/course/${SLUG}`, {headers: {Accept: 'application/json'}, signal: AbortSignal.timeout(15000)});
if (!response.ok) throw new Error(`CMS ответила ${response.status} для ${SLUG}`);
const course = await response.json();

const settings = T.PAGES && T.PAGES[SLUG];
if (!settings || !settings.includes || !settings.instructors) throw new Error(`в генераторе нет настроек страницы ${SLUG}`);
const block = T.assemble({
  css, js, course, slug: SLUG,
  system: 'figure', terms: true, includes: [...settings.includes],
  layout: settings.layout, background: settings.background, anchor: settings.anchor, top: settings.top, bottom: settings.bottom,
});
const ld = T.assembleLd({course, slug: SLUG, instructors: settings.instructors.map(item => ({...item}))});
for (const problem of [...block.problems, ...ld.problems]) console.warn('⚠️ ', problem);

// Предупреждение «⛔⛔⛔ СТОП. ЭТОТ БЛОК НЕ РЕДАКТИРОВАТЬ» оставляем: с него блок начинается и в Тильде (AGENTS.md, раздел 13).
// Служебную шапку генератора (в ней время сборки и список старых блоков страницы) и Google Fonts убираем.
const dropHeader = text => text.replace(/^(<!-- ⛔⛔⛔[\s\S]*?-->\s*)<!-- =+[\s\S]*?-->\s*/, '$1');
const code = dropHeader(block.code)
  .replace(/<link rel="preconnect" href="https:\/\/fonts\.(googleapis|gstatic)\.com"[^>]*>\s*/g, '')
  .replace(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]*>\s*/g, '')
  .trim();
const ldCode = dropHeader(ld.code).trim();
for (const [name, text] of [['блок цены', code], ['микроразметка', ldCode]]) {
  if (!text.startsWith('<!-- ⛔⛔⛔ СТОП')) throw new Error(`${name}: генератор отдал код без предупреждения «СТОП»`);
  if (/<!-- =+\s*\n\s*(БЛОК ЦЕНЫ ИЗ CMS|МИКРОРАЗМЕТКА КУРСА) ·/.test(text)) throw new Error(`${name}: не убрана служебная шапка генератора`);
}
if (/fonts\.googleapis/.test(code)) throw new Error('в блоке цены осталась ссылка на Google Fonts');
// Генератор делит код на две части с 60 000 символов (с запасом). Без шапки и Google Fonts блок короче,
// и одного T123 хватает, как на /teoriya-privyazannosti (около 61 000). Сборщик проверит итог против 65 000.
if (code.length > 63500) throw new Error(`блок цены ${code.length} символов: в один T123 с обёрткой не поместится, делить на два`);
if (!code.includes('data-price-auto') || !code.includes(`data-course="${SLUG}"`)) throw new Error('генератор отдал блок без data-price-auto или без нужного курса');

const indexUrl = new URL('index.html', root);
let index = await fs.readFile(indexUrl, 'utf8');
const put = (name, body) => {
  const pattern = new RegExp(`(<!-- ${name}:start[^>]*-->)[\\s\\S]*?(<!-- ${name}:end -->)`);
  if (!pattern.test(index)) throw new Error(`index.html: нет меток ${name}:start и ${name}:end`);
  index = index.replace(pattern, (_, start, end) => `${start}\n${body}\n${end}`);
};
put('price', code);
put('price-ld', ldCode);
await fs.writeFile(indexUrl, index);
console.log(`блок цены обновлён: ${block.scenarioName}, снимок на ${block.snapshotAt}, ${code.length} символов`);
