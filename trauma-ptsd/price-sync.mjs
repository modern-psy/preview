// Блок цены из CMS: стандартный блок генератора /pricing (apps/preview/pricing/src, есть только локально, в git не входит).
// Сценарий берёт свежие цены курса trauma-ptsd из CMS и вставляет в index.html:
//   • сам блок (стили, запасная разметка со снимком цен, скрипт) между метками price:start и price:end;
//   • микроразметку курса между метками price-ld:start и price-ld:end. Блок цены сам переписывает в ней
//     потоки и цены при каждой загрузке свежих цен.
// Настройки страницы — PAGES['trauma-ptsd'] в apps/preview/pricing/src/tilda-block.js: раскладка academy со своими
// полями и колонкой 10 из 12, фон #f5f5ff, якорь #registration (на него ведут кнопки страницы), без «Гибких условий
// оплаты» (у лендинга они своей секцией ниже формы), пункты «Что входит», преподаватели для разметки.
// До 18.12.2026 курс в CMS назывался course-marketing-data: на сайте стоял блок с этим адресом, а CMS по нему
// теперь отвечает 404, поэтому блок показывал снимок цен от 1 декабря.
// ⛔ Код блока руками не править: только пересобрать этим скриптом.
// Запуск из apps/preview: node trauma-ptsd/price-sync.mjs, потом python3 trauma-ptsd/build-tilda.py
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

const SLUG = 'trauma-ptsd';
const response = await fetch(`${T.API}/api/public/course/${SLUG}`, {headers: {Accept: 'application/json'}, signal: AbortSignal.timeout(15000)});
if (!response.ok) throw new Error(`CMS ответила ${response.status} для ${SLUG}`);
const course = await response.json();

if (!T.PAGES || !T.PAGES[SLUG]) throw new Error(`в генераторе нет настроек страницы ${SLUG}`);
const now = Date.now();
// Те же настройки, что подставляет страница /pricing для этого курса (включая pageCss с полями лендинга)
const block = T.assemble({css, js, course, slug: SLUG, ...T.defaultsFor(SLUG), now});
const ld = T.assembleLd({course, slug: SLUG, ...T.defaultsFor(SLUG), now});
for (const problem of [...block.problems, ...ld.problems]) console.warn('⚠️ ', problem);
// Генератор делит код на два T123 уже после 60 000 символов (с запасом). Тильда принимает в T123 и больше
// (на этой странице есть T123 на 78 000), поэтому до 64 000 символов блок остаётся одним T123.
if (block.parts && block.parts.length > 1 && block.code.length > 64000) throw new Error(`блок цены ${block.code.length} символов: нужен второй T123, сборщик к этому не готов`);
if (block.parts && block.parts.length > 1) console.log(`блок цены ${block.code.length} символов: больше запаса генератора (60 000), но в один T123 помещается`);

const code = block.code.trim();
const ldCode = ld.code.trim();
for (const [name, text] of [['блок цены', code], ['микроразметка', ldCode]]) {
  if (!text.startsWith('<!-- ⛔⛔⛔ СТОП')) throw new Error(`${name}: генератор отдал код без предупреждения «СТОП»`);
  if (/<!-- (price|price-ld):(start|end)/.test(text)) throw new Error(`${name}: в коде метки сборки`);
}
if (code.length > 64000) throw new Error(`блок цены ${code.length} символов: в T123 не поместится`);
if (!code.includes('data-price-auto') || !code.includes(`data-course="${SLUG}"`)) throw new Error('генератор отдал блок без data-price-auto или без нужного курса');
if (!code.includes('id="registration"')) throw new Error('у блока цены нет якоря #registration: кнопки страницы ведут на него');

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
console.log(`блок цены обновлён: ${block.scenarioName}, снимок на ${block.snapshotAt}, ${code.length} символов; микроразметка ${ldCode.length} символов`);
