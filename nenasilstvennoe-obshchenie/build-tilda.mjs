// Сборка блоков T123 для Тильды: один T123 = одна секция, стили и скрипты отдельными блоками.
// Тренинг «Ненасильственное общение». Сборщик взят с /act-social-anxiety (14.12.2026), там та же раскладка блоков.
// Отличия этой страницы от общего образца teoriya-privyazannosti/build-tilda.mjs:
// - курса нет в CMS, поэтому блок цены статичный (секция #price из разметки) и идёт в пакет как обычная секция.
//   Когда курс заведут в CMS, его заменит блок генератора /pricing (<section data-price-auto>) — сборщик тогда остановится.
//   В блоке две цены по датам (7 000 ₽ до 12 января 2027, 10 000 ₽ с 13 января), какую показать, решает скрипт страницы;
// - в секции #signup две формы под табами: «Оплатить сразу» (своя форма, отправляет корзину Тильды) и «Оставить заявку»
//   (общий компонент request-form). Для них на странице Тильды нужны блок корзины T706 и нативная форма 1040_0
//   с именем nenasilstvennoe-obshchenie (условное, README, раздел «Оплата через корзину Тильды»);
// - в первом экране сцена из точек и A/B-тест двух сюжетов («Стена и мост» и «Отработка в парах», 14.12.2026):
//   точки каждой сцены идут своим блоком, движок (scene-dots.js) — отдельным блоком после них;
// - стили компонентов (academy.css, diploma.css, request-form.css) идут в общие блоки стилей вместе с page.css:
//   «Почему выбирают нас» (обёртка .nvc-acad) стоит в двух секциях, поэтому к одной секции его не привязать;
// - у тёмной плашки «Две стороны метода» нет id: имя блока берётся из класса nvc-statement_component;
// - кнопка «Записаться» внизу экрана на телефоне (nvc-dock) лежит вне секций и идёт отдельным блоком.
// Запуск из apps/preview: node nenasilstvennoe-obshchenie/build-tilda.mjs
// Вход: index.html, page.css, page.js, scene-dots.js (их и правим), scene-dots-data.js (собирает scene-src/build_dots.py),
// academy.css, diploma.css, request-form.css и request-form.js (копии общих компонентов, не править). Выход: tilda/*.html, tilda/preview.html, tilda/manifest.json.
// Файлы в tilda/ руками не править: при следующей сборке они перезапишутся.
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';

const root = new URL('./', import.meta.url);
const out = new URL('tilda/', root);
const LIMIT = 65000; // у блока T123 потолок около 65 000 символов
const read = name => fs.readFile(new URL(name, root), 'utf8');
// Картинки страницы на S3: локальный путь → ссылка. Сейчас пусто: рисунок первого экрана рисует скрипт.
// Новая картинка — сначала на S3 (scripts/cms-upload.mjs), потом сюда.
const ASSETS = {};

const sourceRaw = await read('index.html');
const source = Object.entries(ASSETS).reduce((text, [local, cdn]) => text.split(`src="${local}"`).join(`src="${cdn}"`), sourceRaw);
const css = await read('page.css');
const academyCss = await read('academy.css');
const diplomaCss = await read('diploma.css');
const requestFormCss = await read('request-form.css');
const js = await read('page.js');
new Function(js);
// В Тильду скрипт формы идёт без комментариев (request-form.md). Убираем только комментарии на отдельных строках,
// код и строки не трогаем; результат проверяется разбором через new Function.
const requestFormJs = await read('request-form.js');
const stripComments = code => code
  .replace(/^[ \t]*\/\*(?:(?!\*\/)[\s\S])*\*\/[ \t]*\n/gm, '')
  .replace(/^[ \t]*\/\/.*\n/gm, '');
const requestFormJsTilda = stripComments(requestFormJs).trim();
new Function(requestFormJsTilda);

// Сцена первого экрана: движок и точки обеих сцен A/B-теста. Каждая сцена должна быть целиком (наборы lg, md и sm),
// а сцена, записанная в разметке (data-nvc-scene), — среди них.
const sceneJs = await read('scene-dots.js');
new Function(sceneJs);
const sceneDataMatch = (await read('scene-dots-data.js')).match(/window\.nvcSceneDots\s*=\s*(\{[\s\S]*\})\s*;?\s*$/);
if (!sceneDataMatch) throw new Error('scene-dots-data.js: не найдено window.nvcSceneDots = {…}');
const sceneData = JSON.parse(sceneDataMatch[1]);
const SCENE_TITLES = {bridge: '«Стена и мост»', pairs: '«Отработка в парах»'};
for (const key of Object.keys(SCENE_TITLES)) if (['lg', 'md', 'sm'].some(set => !sceneData[key]?.[set])) throw new Error(`scene-dots-data.js: у сцены ${key} нужны наборы lg, md и sm`);
const markupScene = sourceRaw.match(/data-nvc-scene="([a-z]+)"/)?.[1];
if (!sceneData[markupScene]) throw new Error(`index.html: сцены «${markupScene}» из data-nvc-scene нет в scene-dots-data.js`);

// Картинки должны быть с CDN: локальные файлы в Тильду не переносятся.
const local = [...source.matchAll(/(?:src|href)="(\.\/(?!(?:page|academy|diploma|request-form|scene-dots|scene-dots-data)\.(?:css|js))[^"]+|img\/[^"]+)"/g), ...(css + academyCss + diplomaCss + requestFormCss).matchAll(/url\((['"]?)(\.\/|img\/)[^)]*\)/g)];
if (local.length) throw new Error(`Локальные файлы: ${local.map(m => m[1] || m[0]).join(', ')}. Нужны ссылки на CDN (S3), см. ASSETS.`);

// Содержимое <main>: секции и кнопка внизу экрана.
const main = source.match(/<main class="main-wrapper academy-page nvc-page"[^>]*>([\s\S]*)<\/main>/);
if (!main) throw new Error('index.html: не найден <main class="main-wrapper academy-page nvc-page">');
const mainCode = main[1].replace(/<!--[\s\S]*?-->/g, '');
if (/<section\b[^>]*\bdata-price-auto\b/.test(mainCode)) throw new Error('В index.html появился блок цены из CMS: собрать его отдельным T123 перед формой, как на /terapevticheskiy-alyans, а статичную цену убрать');
// Комментарии, где упомянут тег <section> (например, про будущий блок цены из CMS), мешают делить разметку на секции:
// их убираем, остальные комментарии внутри секций остаются.
const sections = [...main[1].replace(/<!--(?:(?!-->)[\s\S])*?<section[\s\S]*?-->/g, '').matchAll(/<section\b[\s\S]*?<\/section>/g)].map(m => m[0]);
const sectionId = markup => markup.match(/<section\b[^>]*\bid="([a-z-]+)"/)?.[1] || markup.match(/<section\b[^>]*\bclass="nvc-([a-z-]+)_component/)?.[1];
const dock = main[1].match(/<div class="nvc-dock"[\s\S]*?<\/div>/)?.[0];
if (!dock) throw new Error('index.html: нет кнопки внизу экрана (nvc-dock)');
const titles = {
  hero: 'Первый экран (сцену из точек рисуют блоки scene)',
  ratings: 'Оценки на отзовиках',
  about: 'О программе: четыре шага метода',
  audience: 'Кому подойдёт',
  results: 'Чему вы научитесь на тренинге',
  statement: 'Две стороны метода: участник и психолог',
  program: 'Программа встреч с датами',
  author: 'Эксперт группы',
  format: 'Как проходит обучение',
  credential: 'Документы: удостоверение и сертификат',
  why: 'Почему выбирают нас',
  academy: 'Об Академии',
  price: 'Стоимость обучения (статичная, курса нет в CMS; две цены по датам; data-price-value питает форму оплаты)',
  signup: 'Оплата через корзину и заявка менеджеру (табы, общий компонент request-form)',
  faq: 'Ответы на популярные вопросы',
};
if (sections.length !== Object.keys(titles).length) throw new Error(`Ожидалось ${Object.keys(titles).length} секций, найдено ${sections.length}`);
for (const markup of sections) if ((markup.match(/<section\b/g) || []).length !== 1) throw new Error('Вложенные <section> не поддерживаются');
const body = sections.join('\n') + dock;

await fs.mkdir(out, {recursive: true});
for (const name of await fs.readdir(out)) if (/^\d\d-.*\.html$|^preview\.html$|^manifest\.json$/.test(name)) await fs.rm(new URL(name, out));
const files = [];
const blocks = [];
let index = 0;
const write = async (slug, text, title, placement) => {
  const name = `${String(index++).padStart(2, '0')}-${slug}.html`;
  if (text.length >= LIMIT) throw new Error(`${name}: ${text.length} символов, лимит T123 ${LIMIT}`);
  await fs.writeFile(new URL(name, out), text);
  files.push({file: name, title, placement, characters: text.length, sha256: createHash('sha256').update(text).digest('hex')});
  blocks.push(text);
};

// 1. Стили страницы, несколько блоков. Общие стили лендингов v1 (/academy-base/v1.css) и их шрифт в пакет НЕ идут:
//    на сайте они уже в custom.css Тильды. page.css режется только по заголовкам разделов «/* ---------- »,
//    которые стоят вне @media; стили компонентов добавляются целыми файлами. Каждый кусок проверяется на парность скобок.
//    Исключение — компоненты v1, которых ещё нет в custom.css сайта: вставка там от 24.10.2026, а табы (tabs-bar)
//    появились в v1 позже. Их правила берутся из v1.css как есть и идут первыми, до стилей страницы.
//    Когда вставку в custom.css обновят, список можно очистить: одинаковые правила в двух местах ничего не ломают.
//    Список сверяется с живым custom.css ниже, в проверках.
const V1_NOT_ON_SITE = ['tabs-bar'];
const v1Css = (await fs.readFile(new URL('../academy-base/v1.css', root), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
// Делит CSS на правила верхнего уровня; из @media берёт только подходящие правила и оставляет @media вокруг них.
const topRules = text => {
  const list = [];
  let depth = 0, start = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '{') depth++;
    else if (text[i] === '}' && --depth === 0) { list.push(text.slice(start, i + 1).trim()); start = i + 1; }
  }
  return list;
};
const pickRules = (text, test) => topRules(text).flatMap(rule => {
  const head = rule.slice(0, rule.indexOf('{')).trim();
  if (head.startsWith('@')) {
    const inner = pickRules(rule.slice(rule.indexOf('{') + 1, -1), test);
    return inner.length ? [`${head} {\n${inner.join('\n')}\n}`] : [];
  }
  return test(head) ? [rule] : [];
});
const v1Missing = V1_NOT_ON_SITE.map(prefix => {
  const rules = pickRules(v1Css, selector => selector.includes(`.${prefix}_`));
  if (!rules.length) throw new Error(`В academy-base/v1.css нет правил .${prefix}_…: убрать «${prefix}» из V1_NOT_ON_SITE`);
  return `/* ---------- Из общих стилей v1: ${prefix} (в custom.css сайта их пока нет) */\n${rules.join('\n')}`;
});
const links = [...source.matchAll(/<link rel="(?:preconnect|stylesheet)"[^>]*>/g)].map(m => m[0]).filter(link => !link.includes('href="./') && !link.includes('/academy-base/'));
const cssParts = [...v1Missing, ...css.trim().split(/\n(?=\/\* -{10} )/), diplomaCss.trim(), academyCss.trim(), requestFormCss.trim()];
const cssChunks = [];
for (const part of cssParts) {
  const last = cssChunks[cssChunks.length - 1];
  if (last !== undefined && last.length + part.length + 1 < LIMIT - 4000) cssChunks[cssChunks.length - 1] = `${last}\n${part}`;
  else cssChunks.push(part);
}
const braces = text => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/"[^"\n]*"/g, '""').split('').reduce((n, ch) => n + (ch === '{') - (ch === '}'), 0);
for (const [i, chunk] of cssChunks.entries()) {
  if (braces(chunk) !== 0) throw new Error(`Стили, кусок ${i + 1}: скобки не парные, разрез попал внутрь правила или @media`);
  const head = i === 0 ? `${links.join('\n')}\n` : '';
  await write(`styles-${i + 1}`, `<!-- ОБЩИЕ СТИЛИ, часть ${i + 1} из ${cssChunks.length}. В начале страницы, до всех секций, части по порядку. Отступы T123 сверху и снизу: 0. -->\n${head}<style>\n${chunk}\n</style>\n`, `Общие стили, часть ${i + 1} из ${cssChunks.length}`, 'STYLE');
}

// 2. Секции: каждая в своей обёртке main-wrapper academy-page nvc-page с data-academy="1", как <main> на превью
//    (каркас v1 и токены страницы держатся на этой обёртке).
const wrap = (id, inner) => `<div class="main-wrapper academy-page nvc-page" data-academy="1" data-nvc-part="${id}">${inner}</div>\n`;
for (const markup of sections) {
  const id = sectionId(markup);
  const title = titles[id];
  if (!title) throw new Error(`Нет названия для секции ${id}`);
  await write(id, `<!-- СЕКЦИЯ ${id}: ${title}. Вставить целиком в отдельный T123 с нулевыми отступами. -->\n${wrap(id, `\n${markup}\n`)}`, title, 'BODY');
}
await write('dock', `<!-- КНОПКА «ЗАПИСАТЬСЯ» ВНИЗУ ЭКРАНА на телефоне (до 767 px). Показывает и прячет её скрипт страницы. После всех секций. -->\n${wrap('dock', `\n${dock}\n`)}`, 'Кнопка «Записаться» внизу экрана на телефоне', 'BODY');

// 3. Скрипт страницы: вопросы-ответы, кнопка внизу экрана, Метрика в заявке, табы, цена и оплата через корзину.
//    Ждёт, пока все секции появятся в документе.
const onReady = code => `<script>\n(() => {\nconst init = () => {\n${code.trim()}\n};\nif (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, {once: true});\nelse init();\n})();\n</script>\n`;
await write('scripts', `<!-- СКРИПТ СТРАНИЦЫ. После всех секций, после блока с формой Тильды и блока корзины. -->\n${onReady(js)}`, 'Скрипт страницы (табы, оплата через корзину)', 'FOOTER');

// 4. Скрипт формы заявки: после блока с формой Тильды и после скрипта страницы, без комментариев.
await write('request-form', `<!-- СКРИПТ ФОРМЫ ЗАЯВКИ (общий компонент request-form). После блока с формой Тильды, сразу за скриптом страницы. -->\n<script>\n${requestFormJsTilda}\n</script>\n`, 'Скрипт формы заявки', 'FOOTER');

// 5. Сцена первого экрана: точки каждой сцены A/B-теста своим блоком, движок после них.
//    Блоки сцен ставятся до блока движка. Если тест закончат, ненужную сцену можно просто удалить со страницы.
for (const [key, title] of Object.entries(SCENE_TITLES)) {
  await write(`scene-${key}`, `<!-- СЦЕНА ИЗ ТОЧЕК ${title}: точки для первого экрана (A/B-тест). До блока «движок сцены». -->\n<script>\nwindow.nvcSceneDots = Object.assign(window.nvcSceneDots || {}, {${JSON.stringify(key)}: ${JSON.stringify(sceneData[key])}});\n</script>\n`, `Сцена первого экрана ${title}: точки`, 'FOOTER');
}
await write('scene', `<!-- ДВИЖОК СЦЕНЫ ПЕРВОГО ЭКРАНА и выбор варианта A/B-теста. После блоков со сценами. -->\n${onReady(sceneJs)}`, 'Сцена первого экрана: движок и A/B-тест', 'FOOTER');

// 6. Микроразметка: курс (цена 7 000 ₽ до 12 января и 10 000 ₽ с 13 января, как в блоке цены) и FAQ, как в index.html.
const ld = [...source.matchAll(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g)].map(m => m[0]);
const courseLd = ld.filter(block => block.includes('"@type": "Course"'));
const faqLd = ld.filter(block => block.includes('"FAQPage"'));
if (courseLd.length !== 1 || faqLd.length !== 1) throw new Error('В index.html нужна ровно одна микроразметка Course и одна FAQPage');
for (const block of [...courseLd, ...faqLd]) JSON.parse(block.replace(/^<script[^>]*>|<\/script>$/g, ''));
const pagePrice = source.match(/data-price-value="(\d+)"/)?.[1];
const ldPrice = courseLd[0].match(/"price":\s*"(\d+)"/)?.[1];
if (!pagePrice || pagePrice !== ldPrice) throw new Error(`Цена в микроразметке (${ldPrice}) не совпадает с ценой на странице (${pagePrice})`);
const latePrice = source.match(/data-price-value="(\d+)" data-price-phase="late"/)?.[1];
const ldLatePrice = courseLd[0].match(/"price":\s*"(\d+)",[^}]*"validFrom"/)?.[1];
if (!latePrice || latePrice !== ldLatePrice) throw new Error(`Новая цена в микроразметке (${ldLatePrice}) не совпадает с новой ценой на странице (${latePrice})`);
await write('seo', `<!-- МИКРОРАЗМЕТКА: курс и FAQ. Отдельный T123 в конце страницы. Тексты FAQ совпадают с секцией faq,\n     цена — с блоком «Стоимость обучения». Меняете цену — меняете её и в блоке, и здесь (в index.html), и пересобираете. -->\n${courseLd[0]}\n${faqLd[0]}\n`, 'Микроразметка курса и FAQ', 'FOOTER');

// Проверки: локальные ссылки, сохранность и уникальность id, целостность якорей, ссылка на корзину.
const all = blocks.join('\n');
if (/(?:src|href)="\.\/|url\((['"]?)\.\/|localhost|127\.0\.0\.1/.test(all)) throw new Error('В блоках остались локальные ссылки');
if (/fonts\.googleapis/.test(all)) throw new Error('В блоках осталась ссылка на Google Fonts');
if (!/href="#order:[^"=]+=\d+"/.test(all)) throw new Error('Нет скрытой ссылки #order:…=цена для корзины Тильды');
const ids = text => [...text.matchAll(/(?<![\w-])id="([^"]+)"/g)].map(m => m[1]);
const sourceIds = ids(body).sort().join();
const exportIds = ids(blocks.filter(b => b.startsWith('<!-- СЕКЦИЯ') || b.startsWith('<!-- КНОПКА')).join(''));
if (sourceIds !== [...exportIds].sort().join()) throw new Error('Набор id в блоках не совпадает с index.html');
if (new Set(exportIds).size !== exportIds.length) throw new Error('Повторяющиеся id в блоках');
for (const link of all.matchAll(/href="#([a-z][a-z0-9-]*)"/g)) if (!exportIds.includes(link[1])) throw new Error(`Якорь без цели: #${link[1]}`);

// Сверка с живым сайтом: каждый класс компонента v1 (вида блок_элемент), который стоит в разметке пакета, должен быть
// либо в custom.css modern-psy.ru, либо среди правил V1_NOT_ON_SITE. Иначе на Тильде он останется без стилей,
// хотя на превью всё в порядке (там v1.css подключён целиком). Так 09.12.2026 табы в #signup вышли голыми кнопками.
// Без сети сверка пропускается с предупреждением.
const SITE_CSS = 'https://modern-psy.ru/custom.css';
const componentClasses = text => new Set([...text.matchAll(/\.([a-z][a-z0-9-]*_[a-z0-9-]+)/g)].map(m => m[1]));
try {
  const response = await fetch(SITE_CSS, {signal: AbortSignal.timeout(15000)});
  if (!response.ok) throw new Error(`ответ ${response.status}`);
  const siteClasses = componentClasses(await response.text());
  const carried = componentClasses(v1Missing.join('\n'));
  const used = new Set([...body.matchAll(/class="([^"]+)"/g)].flatMap(m => m[1].split(/\s+/)));
  const bare = [...componentClasses(v1Css)].filter(name => used.has(name) && !siteClasses.has(name) && !carried.has(name));
  if (bare.length) throw new Error(`На сайте нет стилей v1 для ${bare.map(name => `.${name}`).join(', ')}: в custom.css Тильды их пока нет. Добавить префикс компонента в V1_NOT_ON_SITE`);
} catch (error) {
  if (error.message.startsWith('На сайте нет стилей')) throw error;
  console.warn(`Предупреждение: не удалось сверить стили с ${SITE_CSS} (${error.message}). Проверьте preview.html при сети.`);
}

// preview.html: блоки в обёртках, как их рисует Тильда. Общие стили берутся из настоящего custom.css сайта, а не из
// academy-base/v1.css: так превью покажет то же, что Тильда, если в custom.css чего-то из v1 не хватает. Нужна сеть.
const preview = `<!doctype html>\n<html lang="ru"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Ненасильственное общение: проверка блоков T123</title>\n<link rel="stylesheet" href="${SITE_CSS}"><!-- custom.css сайта: общие стили v1 в том виде, в каком они сейчас в Тильде -->
<style>body { margin: 0; background: #f5f5f5; }</style></head><body><div id="allrecords">\n${blocks.map(block => `<div class="t-rec"><div class="t123"><div class="t-container_100"><div class="t-width t-width_100">\n${block}</div></div></div></div>\n`).join('')}</div></body></html>\n`;
await fs.writeFile(new URL('preview.html', out), preview);
await fs.writeFile(new URL('manifest.json', out), JSON.stringify(files, null, 2) + '\n');
console.log(`Готово: ${sections.length} секций, ${files.length} блоков T123, каждый меньше ${LIMIT} символов. Цены ${pagePrice} и ${latePrice} ₽ статичные: курс не в CMS.`);
for (const file of files) console.log(`  ${file.file}  ${file.characters}`);
