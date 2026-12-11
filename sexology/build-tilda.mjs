// Сборка блоков T123 для Тильды: один T123 = одна секция, стили и скрипты отдельными блоками.
// Копия teoriya-privyazannosti/build-tilda.mjs (11.12.2026). Отличия этой страницы:
// - блок цены из CMS (генератор /pricing, курс sexology) больше лимита одного T123 (две карточки с шагами),
//   поэтому он идёт двумя T123 подряд, как делит его сам генератор: 1 из 2 — разметка, стили и снимок цен,
//   2 из 2 — скрипт. Оба перед формой #signup. Сам блок вшивает в index.html price-sync.mjs, здесь он только
//   режется по границе скрипта, код не меняется;
// - форма одна (общий компонент request-form): #signup, её стили идут в блок этой секции;
// - окно 18+ (просьба юристов, 11.12.2026; метки age-gate в начале <main>) идёт отдельным T123 первым среди секций,
//   до первого экрана: его скрипт открывает окно до отрисовки страницы. Стили окна — в page.css (раздел 19);
// - две кнопки ведут в попапы, которые уже стоят на живой странице Тильды: #free-sexology (бесплатные лекции)
//   и #minicourse-sexology (мини-курс). Их не переименовывать;
// - page.css больше лимита T123, поэтому общие стили разбиты на несколько блоков по границам разделов;
// - данные точек первого экрана тоже больше лимита: набор для компьютера (lg) отдельным блоком,
//   набор для телефона (sm) вместе с движком scene-dots.js во втором.
// Запуск из apps/preview: node sexology/build-tilda.mjs
// Перед сборкой обновить цены: node sexology/price-sync.mjs (снимок цен вшивается в блок цены).
// Вход: index.html, page.css, page.js (их и правим), academy.css, diploma.css, request-form.css и request-form.js
// (копии общих компонентов), scene-dots.js и scene-dots-data.js (сцена первого экрана, данные собирает скрипт из README).
// Выход: tilda/*.html, tilda/preview.html, tilda/manifest.json.
// Файлы в tilda/ руками не править: при следующей сборке они перезапишутся.
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';

const root = new URL('./', import.meta.url);
const out = new URL('tilda/', root);
const LIMIT = 65000; // у блока T123 потолок около 65 000 символов
const read = name => fs.readFile(new URL(name, root), 'utf8');
// Якоря, которые ведут не в секцию, а в попап Тильды на странице (оба уже есть на живой странице /sexology).
const POPUPS = ['free-sexology', 'minicourse-sexology'];

const source = await read('index.html');
const css = await read('page.css');
// Стили общего компонента Web Academy «Почему выбирают нас»: идут внутри блока секции academy.
const academyCss = await read('academy.css');
// Стили общего блока «Диплом» (копия web-academy/shared/academy/diploma.css): идут внутри блока секции diploma.
const diplomaCss = await read('diploma.css');
const js = await read('page.js');
// Сцена первого экрана из точек: данные (window.sexoSceneDots = {lg, sm}) и движок
const sceneDataSource = await read('scene-dots-data.js');
const sceneJs = await read('scene-dots.js');
new Function(sceneJs);
const sceneDataMatch = sceneDataSource.match(/window\.sexoSceneDots\s*=\s*(\{[\s\S]*\})\s*;?\s*$/);
if (!sceneDataMatch) throw new Error('scene-dots-data.js: не найдено window.sexoSceneDots = {…}');
const sceneData = JSON.parse(sceneDataMatch[1]);
if (!sceneData.lg || !sceneData.sm) throw new Error('scene-dots-data.js: нужны наборы lg и sm');
// Форма заявки: копия общего компонента Академии (её кладёт request-form-sync.mjs).
const requestFormCss = await read('request-form.css');
const requestFormJs = await read('request-form.js');
// В Тильду скрипт формы идёт без комментариев (request-form.md). Убираем только комментарии на отдельных строках,
// код и строки не трогаем; результат проверяется ниже разбором через new Function.
const stripComments = code => code
  .replace(/^[ \t]*\/\*(?:(?!\*\/)[\s\S])*\*\/[ \t]*\n/gm, '')
  .replace(/^[ \t]*\/\/.*\n/gm, '');
const requestFormJsTilda = stripComments(requestFormJs).trim();
new Function(requestFormJsTilda);
// Предупреждение «⛔ СТОП. ЭТОТ БЛОК НЕ РЕДАКТИРОВАТЬ» берём у генератора цен, чтобы текст был один.
// В Тильде код блока цены должен начинаться с него (AGENTS.md, раздел 13).
const generator = await fs.readFile(new URL('../pricing/src/tilda-block.js', root), 'utf8');
const stopMatch = generator.match(/var DO_NOT_TOUCH = ('[\s\S]*?');\n/);
if (!stopMatch) throw new Error('pricing/src/tilda-block.js: не найдено предупреждение DO_NOT_TOUCH');
const STOP = new Function(`return ${stopMatch[1]};`)();

// Картинки должны быть с CDN: локальные файлы в Тильду не переносятся.
const local = [...source.matchAll(/(?:src|href)="(\.\/(?!(?:page|academy|diploma|request-form|scene-dots|scene-dots-data)\.(?:css|js))[^"]+|img\/[^"]+)"/g), ...(css + academyCss + diplomaCss + requestFormCss).matchAll(/url\((['"]?)(\.\/|img\/)[^)]*\)/g)];
if (local.length) throw new Error(`Локальные файлы: ${local.map(m => m[1] || m[0]).join(', ')}. Нужны ссылки на CDN (S3).`);

// Содержимое <main>. Блок цены (между метками price) — готовый блок генератора, идёт отдельными T123 как есть.
const main = source.match(/<main class="main-wrapper academy-page sexo-page"[^>]*>([\s\S]*)<\/main>/);
if (!main) throw new Error('index.html: не найден <main class="main-wrapper academy-page sexo-page">');
const priceMatch = main[1].match(/<!-- price:start[^>]*-->([\s\S]*?)<!-- price:end -->/);
if (!priceMatch || !priceMatch[1].includes('data-price-auto')) throw new Error('index.html: нет блока цены, сначала запустить price-sync.mjs');
const priceBlock = priceMatch[1].trim();
// Окно 18+: разметка и скрипт между метками age-gate, идёт своим T123 перед первым экраном
const gateMatch = main[1].match(/<!-- age-gate:start[\s\S]*?-->([\s\S]*?)<!-- age-gate:end -->/);
if (!gateMatch || !gateMatch[1].includes('data-age-gate')) throw new Error('index.html: нет окна 18+ (метки age-gate)');
const gateBlock = gateMatch[1].trim();
new Function(gateBlock.match(/<script>([\s\S]*?)<\/script>/)[1]);
const body = main[1].replace(priceMatch[0], '').replace(gateMatch[0], '');
const sections = [...body.matchAll(/<section\b[\s\S]*?<\/section>/g)].map(m => m[0]);
const sectionId = markup => markup.match(/<section\b[^>]*\bid="([a-z-]+)"/)[1];
const titles = {
  hero: 'Первый экран (сцену из точек рисуют блоки scene)',
  trust: 'Строка доверия (бегущая)',
  pain: 'Почему психологи не берут сексологические запросы',
  audience: 'Для кого программа',
  when: 'Когда клиенту нужен сексолог (вкладки)',
  ratings: 'Оценки Академии',
  result: 'Чему вы научитесь',
  practice: 'Много практики и отработки навыков',
  program: 'Программа обучения (переключатель «С нуля / Для психологов»)',
  teachers: 'Преподаватели (вкладки)',
  'free-lessons': 'Бесплатные лекции, кнопка открывает попап Тильды #free-sexology',
  diploma: 'Диплом, со стилями общего блока «Диплом»',
  academy: 'Почему выбирают нас, со стилями компонента «Витрина Академии»',
  signup: 'Форма заявки (общий компонент request-form), со стилями компонента',
  'demo-lessons': 'Мини-курс и грант, кнопка открывает попап Тильды #minicourse-sexology',
  faq: 'Ответы на популярные вопросы',
};
if (sections.length !== Object.keys(titles).length) throw new Error(`Ожидалось ${Object.keys(titles).length} секций, найдено ${sections.length}`);
for (const markup of sections) if ((markup.match(/<section\b/g) || []).length !== 1) throw new Error('Вложенные <section> не поддерживаются');

// Блок цены целиком или двумя частями. Делим так же, как генератор (pricing/src/tilda-block.js, «Большой блок
// не влезает в один T123»): часть 1 — шапка, разметка, стили, снимок цен и страховочный таймер; часть 2 — скрипт.
// В шапке меняется только строка «Один блок T123 целиком.», у скрипта нет списка заменяемых блоков.
const priceHead = priceBlock.match(/^<!-- =+\n[\s\S]*?=+ -->\n*/);
if (!priceHead) throw new Error('Блок цены: не найдена шапка-комментарий генератора');
const ONE = '     Один блок T123 целиком.\n';
if (!priceHead[0].includes(ONE)) throw new Error('Блок цены: в шапке нет строки «Один блок T123 целиком.»');
const priceRest = priceBlock.slice(priceHead[0].length);
const scriptAt = priceRest.indexOf('\n<script>\n');
if (scriptAt < 0 || priceRest.indexOf('\n<script>\n', scriptAt + 1) >= 0) throw new Error('Блок цены: скрипт генератора не найден или найден дважды');
const priceMarkup = priceRest.slice(0, scriptAt).trim();
const priceScript = priceRest.slice(scriptAt + 1).trim();
if (!priceMarkup.includes('data-price-auto-snapshot') || !priceMarkup.includes('setTimeout(') || !priceScript.endsWith('</script>')) throw new Error('Блок цены: разрез попал не туда');
const priceHeadText = priceHead[0].trim();
const markupHead = priceHeadText.replace(ONE, '     БЛОК 1 ИЗ 2: разметка, стили и снимок цен. Сразу под ним на странице\n     должен стоять блок 2 из 2 со скриптом: без него цены не загрузятся.\n');
const scriptHead = priceHeadText.replace(ONE, '     БЛОК 2 ИЗ 2: скрипт блока цены. Стоит сразу под блоком 1 из 2.\n').replace(/     Заменяет на странице:\n(?:     • .*\n)*/, '');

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
//    которые стоят вне @media: каждый кусок проверяется на парность фигурных скобок.
const links = [...source.matchAll(/<link rel="(?:preconnect|stylesheet)"[^>]*>/g)].map(m => m[0]).filter(link => !link.includes('href="./') && !link.includes('/academy-base/'));
const cssParts = css.trim().split(/\n(?=\/\* -{10} )/);
const cssChunks = [];
for (const part of cssParts) {
  const last = cssChunks[cssChunks.length - 1];
  if (last !== undefined && last.length + part.length + 1 < LIMIT - 4000) cssChunks[cssChunks.length - 1] = `${last}\n${part}`;
  else cssChunks.push(part);
}
const braces = text => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/"[^"\n]*"/g, '""').split('').reduce((n, ch) => n + (ch === '{') - (ch === '}'), 0);
for (const [i, chunk] of cssChunks.entries()) {
  if (braces(chunk) !== 0) throw new Error(`page.css, кусок ${i + 1}: скобки не парные, разрез попал внутрь правила или @media`);
  const head = i === 0 ? `${links.join('\n')}\n` : '';
  await write(`styles-${i + 1}`, `<!-- ОБЩИЕ СТИЛИ, часть ${i + 1} из ${cssChunks.length}. В начале страницы, до всех секций, части по порядку. Отступы T123 сверху и снизу: 0. -->\n${head}<style>\n${chunk}\n</style>\n`, `Общие стили, часть ${i + 1} из ${cssChunks.length}`, 'STYLE');
}

// 2. Секции: каждая в своей обёртке main-wrapper academy-page sexo-page с data-academy="1", как <main> на превью
//    (каркас v1 и токены страницы держатся на этой обёртке). Перед формой — блок цены, двумя T123 подряд.
const wrap = (id, inner) => `<div class="main-wrapper academy-page sexo-page" data-academy="1" data-sexo-part="${id}">${inner}</div>\n`;
const priceNote = 'Собирает price-sync.mjs, руками не править. Скрипт сам берёт свежие цены и обновляет микроразметку курса.';
await write('age-gate', `<!-- ОКНО 18+ (просьба юристов). Отдельный T123 с нулевыми отступами ПЕРВЫМ среди секций, до первого экрана:
     скрипт внутри открывает окно до отрисовки страницы. Ответ «да» хранится в браузере, второй раз окно не показывается.
     Текст окна — от юристов, без них не править. Стили окна — в блоках общих стилей. -->\n${wrap('age-gate', `\n${gateBlock}\n`)}`, 'Окно 18+: размытие и вопрос о совершеннолетии', 'BODY');
for (const markup of sections) {
  const id = sectionId(markup);
  const title = titles[id];
  if (!title) throw new Error(`Нет названия для секции ${id}`);
  if (id === 'signup') {
    // Блок цены из генератора: свои стили и скрипт внутри, цены из CMS. Обёртка .sexo-page переключает его на шрифт v1.
    // Если блок помещается в один T123 (цены поменяются), идёт одним блоком, как на /teoriya-privyazannosti.
    const whole = `${priceHeadText}\n\n${priceMarkup}\n${priceScript}`;
    if (`${STOP}\n${whole}`.length + 600 < LIMIT) {
      await write('price', `${STOP}\n<!-- БЛОК ЦЕНЫ ИЗ CMS (генератор apps/preview/pricing, курс sexology). Отдельный T123 перед формой.\n     ${priceNote} -->\n${wrap('price', `\n${whole}\n`)}`, 'Стоимость обучения (блок цены из CMS)', 'BODY');
    } else {
      await write('price', `${STOP}\n<!-- БЛОК ЦЕНЫ ИЗ CMS, 1 ИЗ 2 (генератор apps/preview/pricing, курс sexology). Отдельный T123 перед формой,\n     сразу под ним — блок «2 из 2» со скриптом. ${priceNote} -->\n${wrap('price', `\n${markupHead}\n\n${priceMarkup}\n`)}`, 'Стоимость обучения, 1 из 2: разметка, стили и снимок цен', 'BODY');
      await write('price-script', `${STOP}\n<!-- БЛОК ЦЕНЫ ИЗ CMS, 2 ИЗ 2: скрипт. Отдельный T123 сразу под блоком «1 из 2», перед формой. Руками не править. -->\n${scriptHead}\n${priceScript}\n`, 'Стоимость обучения, 2 из 2: скрипт блока цены', 'BODY');
    }
  }
  const style = id === 'academy' ? academyCss : id === 'diploma' ? diplomaCss : id === 'signup' ? requestFormCss : '';
  await write(id, `<!-- СЕКЦИЯ ${id}: ${title}. Вставить целиком в отдельный T123 с нулевыми отступами. -->\n${style ? `<style>\n${style.trim()}\n</style>\n` : ''}${wrap(id, `\n${markup}\n`)}`, title, 'BODY');
}

// 3. Скрипт страницы: Метрика для формы, вкладки, анимации карточек. Ждёт, пока все секции появятся в документе.
const onReady = code => `<script>\n(() => {\nconst init = () => {\n${code.trim()}\n};\nif (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, {once: true});\nelse init();\n})();\n</script>\n`;
await write('scripts', `<!-- СКРИПТ СТРАНИЦЫ. После всех секций и после блока с формой Тильды. -->\n${onReady(js)}`, 'Скрипт страницы', 'FOOTER');

// 4. Скрипт формы заявки: после блока с формой Тильды и после скрипта страницы, без комментариев.
await write('request-form', `<!-- СКРИПТ ФОРМЫ ЗАЯВКИ (общий компонент request-form). После блока с формой Тильды, сразу за скриптом страницы. -->\n<script>\n${requestFormJsTilda}\n</script>\n`, 'Скрипт формы заявки', 'FOOTER');

// 5. Сцена первого экрана из точек: два блока, строго по порядку. Первый кладёт точки для компьютера,
//    второй — точки для телефона и запускает движок (холст встаёт в [data-scene] первого экрана).
await write('scene-data', `<!-- СЦЕНА ИЗ ТОЧЕК, часть 1 из 2: точки для компьютера и планшета. Сразу перед блоком «часть 2 из 2». -->\n<script>\nwindow.sexoSceneDots = Object.assign(window.sexoSceneDots || {}, {lg: ${JSON.stringify(sceneData.lg)}});\n</script>\n`, 'Сцена первого экрана: точки для компьютера', 'FOOTER');
await write('scene', `<!-- СЦЕНА ИЗ ТОЧЕК, часть 2 из 2: точки для телефона и движок сцены «Консультация пары». После части 1. -->\n<script>\nwindow.sexoSceneDots = Object.assign(window.sexoSceneDots || {}, {sm: ${JSON.stringify(sceneData.sm)}});\n</script>\n${onReady(sceneJs)}`, 'Сцена первого экрана: точки для телефона и движок', 'FOOTER');

// 6. Микроразметка: курс (из генератора цен, блок цены переписывает в ней потоки и цены) и FAQ.
//    Организация размечена внутри курса (provider), отдельный блок организации в пакет не идёт.
const courseLd = source.match(/<!-- price-ld:start[^>]*-->([\s\S]*?)<!-- price-ld:end -->/);
if (!courseLd || !courseLd[1].includes('data-price-auto-ld="sexology"')) throw new Error('index.html: нет микроразметки курса, сначала запустить price-sync.mjs');
const faqLd = [...source.matchAll(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g)].map(m => m[0]).filter(block => block.includes('"FAQPage"'));
if (faqLd.length !== 1) throw new Error('В index.html не найдена микроразметка FAQPage');
for (const block of [courseLd[1].match(/<script[^>]*>([\s\S]*?)<\/script>/)[1], faqLd[0].replace(/^<script[^>]*>|<\/script>$/g, '')]) JSON.parse(block);
await write('seo', `<!-- МИКРОРАЗМЕТКА: курс и FAQ. Отдельный T123 в конце страницы. Потоки и цены курса блок цены обновляет сам;\n     тексты FAQ совпадают с секцией faq. Если на странице уже есть разметка курса (Course), её убрать. -->\n${courseLd[1].trim()}\n${faqLd[0]}\n`, 'Микроразметка курса и FAQ', 'FOOTER');

// Проверки: локальные ссылки (и пути от корня превью: в Тильде их нет), сохранность и уникальность id, целостность якорей.
const all = blocks.join('\n');
if (/(?:src|href)="\.\/|url\((['"]?)\.\/|localhost|127\.0\.0\.1/.test(all)) throw new Error('В блоках остались локальные ссылки');
const rooted = all.match(/(?:src|href|poster|srcset)="\/(?!\/)[^"]*"|url\((['"]?)\/(?!\/)[^)]*\)/);
if (rooted) throw new Error(`В блоках остался путь от корня превью: ${rooted[0]}. На сайте Тильды такого файла нет, нужна полная ссылка (S3).`);
if (/fonts\.googleapis/.test(all)) throw new Error('В блоках осталась ссылка на Google Fonts');
const ids = text => [...text.matchAll(/(?<![\w-])id="([^"]+)"/g)].map(m => m[1]);
const sourceIds = [...ids(body), ...ids(priceBlock), ...ids(gateBlock)].sort().join();
const exportIds = ids(blocks.filter(b => b.includes('<!-- СЕКЦИЯ') || b.includes('<!-- БЛОК ЦЕНЫ') || b.startsWith('<!-- ОКНО 18+')).join(''));
if (sourceIds !== [...exportIds].sort().join()) throw new Error('Набор id в блоках не совпадает с index.html');
if (new Set(exportIds).size !== exportIds.length) throw new Error('Повторяющиеся id в блоках');
for (const link of all.matchAll(/href="#([a-z][a-z0-9-]*)"/g)) if (!exportIds.includes(link[1]) && !POPUPS.includes(link[1])) throw new Error(`Якорь без цели: #${link[1]}`);

// preview.html: блоки в обёртках, как их рисует Тильда, плюс правило ссылок из custom.css сайта.
const preview = `<!doctype html>\n<html lang="ru"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Сексология: проверка блоков T123</title>\n<link rel="stylesheet" href="../../academy-base/v1.css"><!-- на сайте v1 лежит в custom.css Тильды -->
<style>/* как в custom.css на modern-psy.ru */ a { color: inherit !important; } body { margin: 0; background: #f5f5f5; }</style></head><body><div id="allrecords">\n${blocks.map(block => `<div class="t-rec"><div class="t123"><div class="t-container_100"><div class="t-width t-width_100">\n${block}</div></div></div></div>\n`).join('')}</div></body></html>\n`;
await fs.writeFile(new URL('preview.html', out), preview);
await fs.writeFile(new URL('manifest.json', out), JSON.stringify(files, null, 2) + '\n');
console.log(`Готово: ${sections.length} секций и блок цены, ${files.length} блоков T123, каждый меньше ${LIMIT} символов.`);
for (const file of files) console.log(`  ${file.file}  ${file.characters}`);
