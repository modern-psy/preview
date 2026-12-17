// Сборка блоков T123 для Тильды: один T123 = одна секция, стили и скрипты отдельными блоками.
// По образцу supervizorstvo/build-tilda.mjs.
// Запуск из apps/preview: node battle-trauma-ptsd/build-tilda.mjs
// Вход: index.html, page.css, blocks.css, page.js (их и правим), academy.css, diploma.css, request-form.css
// и request-form.js (копии общих компонентов, руками не править), scene-dots.js и scene-dots-data.js (сцена первого
// экрана; данные собирает скрипт scene-src/build_dots.py, README лендинга). Сцена — один блок T123: точки
// и движок вместе (около 45 000 символов). Если после пересборки точек блок перерастёт 65 000, сборка остановится:
// тогда делить на два блока, как на /sexology.
// Выход: tilda/*.html, tilda/preview.html, tilda/manifest.json.
// Файлы в tilda/ руками не править: при следующей сборке они перезапишутся.
//
// ⛔ БЛОК ЦЕНЫ В ПАКЕТ НЕ ВХОДИТ. На странице Тильды он стоит отдельным блоком rec6428081701 со своими стилями
// и скриптом, его не трогаем (AGENTS.md, раздел 13). В index.html лежит его копия между метками
// price-live:start и price-live:end — только чтобы превью выглядело как сайт. Сборщик её вырезает,
// а в preview.html ставит обратно на то же место, без изменений.
import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';

const root = new URL('./', import.meta.url);
const out = new URL('tilda/', root);
const LIMIT = 65000; // у блока T123 потолок около 65 000 символов
const read = name => fs.readFile(new URL(name, root), 'utf8');

const source = await read('index.html');
const css = await read('page.css');
// Порядок стилей как на превью (index.html): diploma → page → academy → blocks → request-form.
// diploma.css и page.css — первый блок стилей, blocks.css — второй (вместе не помещаются в один T123).
const blocksCss = await read('blocks.css');
const diplomaCss = await read('diploma.css');
// Стили отдельных блоков идут внутри своих секций.
const academyCss = await read('academy.css');
const requestFormCss = await read('request-form.css');
const js = await read('page.js');
const requestFormJs = await read('request-form.js');
const sceneJs = await read('scene-dots.js');
new Function(sceneJs);
const sceneDataMatch = (await read('scene-dots-data.js')).match(/window\.btpSceneDots\s*=\s*(\{[\s\S]*\})\s*;?\s*$/);
if (!sceneDataMatch) throw new Error('scene-dots-data.js: не найдено window.btpSceneDots = {…}');
const sceneData = JSON.parse(sceneDataMatch[1]);
if (!sceneData.lg || !sceneData.sm) throw new Error('scene-dots-data.js: нужны наборы lg и sm');
// В Тильду скрипт формы идёт без комментариев. Убираем только комментарии на отдельных строках,
// код и строки не трогаем; результат проверяется ниже разбором через new Function.
const stripComments = code => code
  .replace(/^[ \t]*\/\*(?:(?!\*\/)[\s\S])*\*\/[ \t]*\n/gm, '')
  .replace(/^[ \t]*\/\/.*\n/gm, '');
const requestFormJsTilda = stripComments(requestFormJs).trim();
new Function(requestFormJsTilda);

const main = source.match(/<main class="main-wrapper academy-page btp-page"[^>]*>([\s\S]*)<\/main>/);
if (!main) throw new Error('index.html: не найден <main class="main-wrapper academy-page btp-page">');
// Копию блока цены вырезаем: в пакет она не идёт.
const PRICE = /[ \t]*<!-- price-live:start -->[\s\S]*?<!-- price-live:end -->\n?/;
const priceCopy = main[1].match(PRICE);
if (!priceCopy) throw new Error('index.html: не найдены метки price-live:start и price-live:end');
const body = main[1].replace(PRICE, '');
if (/data-battle-trauma-pricing|data-price-auto|price-auto_component/.test(body)) throw new Error('Вне меток price-live остался код блока цены');

// Картинки должны быть с CDN: локальные файлы в Тильду не переносятся.
const styles = [css, blocksCss, diplomaCss, academyCss, requestFormCss].join('\n');
const local = [...body.matchAll(/(?:src|href)="(\.\/[^"]+|img\/[^"]+)"/g), ...styles.matchAll(/url\((['"]?)(\.\/|img\/)[^)]*\)/g)];
if (local.length) throw new Error(`Локальные файлы: ${local.map(m => m[1] || m[0]).join(', ')}. Нужны ссылки на S3 или CDN Тильды.`);

const sections = [...body.matchAll(/<section\b[\s\S]*?<\/section>/g)].map(m => m[0]);
const titles = {
  hero: 'Первый экран (сцену из точек рисуют блоки scene)',
  trust: 'Строка доверия',
  challenge: 'Военная травма как профессиональный вызов: три тезиса',
  benefits: 'Преимущества программы (тёмная плашка)',
  audience: 'Для кого этот курс и оценки на площадках',
  learn: 'Чему вы научитесь на курсе',
  formats: 'Форматы обучения',
  teachers: 'Авторы и преподаватели курса',
  program: 'Программа обучения, три раздела',
  certificate: 'Удостоверение о повышении квалификации',
  academy: 'Почему выбирают нас, со стилями компонента «Витрина Академии»',
  terms: 'Гибкие условия оплаты (вместо старого блока rec6726405601)',
  signup: 'Форма заявки (общий компонент request-form), со стилями компонента',
  faq: 'Ответы на популярные вопросы',
};
if (sections.length !== Object.keys(titles).length) throw new Error(`Ожидалось ${Object.keys(titles).length} секций, найдено ${sections.length}`);
for (const markup of sections) if ((markup.match(/<section\b/g) || []).length !== 1) throw new Error('Вложенные <section> не поддерживаются');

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
  blocks.push({slug, text});
};

// 1. Стили страницы. Общие стили лендингов v1 (/academy-base/v1.css) и их шрифт в пакет НЕ идут:
//    на сайте они уже в custom.css Тильды.
const links = [...source.matchAll(/<link rel="preconnect"[^>]*>/g)].map(m => m[0]);
await write('styles', `<!-- ОБЩИЕ СТИЛИ, часть 1 (diploma.css и page.css). Первый T123 страницы, до всех секций. Отступы T123 сверху и снизу: 0. -->\n${links.join('\n')}\n<style>\n${diplomaCss.trim()}\n${css.trim()}\n</style>\n`, 'Общие стили, часть 1', 'STYLE');
await write('styles-blocks', `<!-- ОБЩИЕ СТИЛИ, часть 2 (blocks.css). Второй T123, сразу за первым. -->\n<style>\n${blocksCss.trim()}\n</style>\n`, 'Общие стили, часть 2', 'STYLE');

// 2. Секции: каждая в своей обёртке main-wrapper academy-page btp-page с data-academy="1", как <main> на превью.
const wrap = (id, inner) => `<div class="main-wrapper academy-page btp-page" data-academy="1" data-btp-part="${id}">${inner}</div>\n`;
const ownStyle = {academy: academyCss, signup: requestFormCss};
for (const markup of sections) {
  const id = markup.match(/<section\b[^>]*\bid="([a-z-]+)"/)[1];
  const title = titles[id];
  if (!title) throw new Error(`Нет названия для секции ${id}`);
  const style = ownStyle[id] ? `<style>\n${ownStyle[id].trim()}\n</style>\n` : '';
  const note = id === 'terms' ? ' Ставится сразу ПОСЛЕ блока цены rec6428081701 (его не трогать).' : '';
  await write(id, `<!-- СЕКЦИЯ ${id}: ${title}. Вставить целиком в отдельный T123 с нулевыми отступами.${note} -->\n${style}${wrap(id, `\n${markup}\n`)}`, title, 'BODY');
}

// 3. Скрипт страницы: CMS, вкладки, FAQ, бегущая строка, номер Метрики для формы.
//    Ждёт, пока все секции появятся в документе. Блок цены не трогает.
await write('scripts', `<!-- СКРИПТ СТРАНИЦЫ. После всех секций и после блока с формой Тильды. -->\n<script>\n(() => {\nconst init = () => {\n${js.trim()}\n};\nif (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, {once: true});\nelse init();\n})();\n</script>\n`, 'Скрипт страницы', 'FOOTER');

// 3а. Сцена первого экрана из точек: точки (lg — компьютер и планшет, sm — телефон) и движок одним блоком,
//     сразу за скриптом страницы. Холст встаёт в [data-scene] первого экрана.
await write('scene', `<!-- СЦЕНА ИЗ ТОЧЕК «Каска на столе»: точки и движок. Сразу за скриптом страницы. -->\n<script>\nwindow.btpSceneDots = ${JSON.stringify(sceneData)};\n</script>\n<script>\n(() => {\nconst init = () => {\n${sceneJs.trim()}\n};\nif (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, {once: true});\nelse init();\n})();\n</script>\n`, 'Сцена первого экрана: точки и движок', 'FOOTER');

// 4. Скрипт формы заявки: после блока с формой Тильды и после скрипта страницы, без комментариев.
await write('request-form', `<!-- СКРИПТ ФОРМЫ ЗАЯВКИ (общий компонент request-form). После блока с формой Тильды, сразу за скриптом страницы. -->\n<script>\n${requestFormJsTilda}\n</script>\n`, 'Скрипт формы заявки', 'FOOTER');

// 5. Микроразметка: курс и FAQ (оба блока JSON-LD из index.html). Цены в разметке курса нет:
//    цену показывает чужой блок rec6428081701, разметку с ценой с ним не сверить.
const ld = [...source.matchAll(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g)].map(m => m[0]);
if (!ld.some(b => b.includes('"Course"')) || !ld.some(b => b.includes('"FAQPage"'))) throw new Error('index.html: нет микроразметки Course или FAQPage');
for (const b of ld) JSON.parse(b.replace(/^<script[^>]*>|<\/script>$/g, ''));
await write('seo', `<!-- МИКРОРАЗМЕТКА: курс и FAQ. Отдельный T123 в конце страницы. Тексты FAQ совпадают с секцией faq. -->\n${ld.join('\n')}\n`, 'Микроразметка курса и FAQ', 'FOOTER');

// Проверки: локальные ссылки, сохранность и уникальность id, целостность якорей.
const all = blocks.map(b => b.text).join('\n');
if (/(?:src|href)="\.\/|(?:src|href)="img\/|url\((['"]?)\.\/|localhost|127\.0\.0\.1/.test(all)) throw new Error('В блоках остались локальные ссылки');
if (/fonts\.googleapis/.test(all)) throw new Error('В блоках осталась ссылка на Google Fonts');
if (/data-battle-trauma-pricing|price-auto_component/.test(all)) throw new Error('В пакет попал код блока цены');
const ids = text => [...text.matchAll(/(?<![\w-])id="([^"]+)"/g)].map(m => m[1]);
const sourceIds = ids(body).sort().join();
const exportIds = ids(blocks.filter(b => b.text.startsWith('<!-- СЕКЦИЯ')).map(b => b.text).join(''));
if (sourceIds !== [...exportIds].sort().join()) throw new Error('Набор id в блоках не совпадает с index.html');
if (new Set(exportIds).size !== exportIds.length) throw new Error('Повторяющиеся id в блоках');
for (const link of all.matchAll(/href="#([a-z][a-z0-9-]*)"/g)) if (!exportIds.includes(link[1])) throw new Error(`Якорь без цели: #${link[1]}`);

// preview.html: блоки в обёртках, как их рисует Тильда, плюс правило ссылок из custom.css сайта.
// Копия блока цены стоит на своём месте (между academy и terms) только для проверки глазами.
const rec = text => `<div class="t-rec"><div class="t123"><div class="t-container_100"><div class="t-width t-width_100">\n${text}</div></div></div></div>\n`;
const priceRec = `<!-- Копия блока цены rec6428081701 с сайта. В пакет не входит, в Тильде остаётся как есть. -->\n<div class="main-wrapper academy-page btp-page" data-academy="1">\n${priceCopy[0]}</div>\n`;
const previewBlocks = blocks.map(b => (b.slug === 'terms' ? rec(priceRec) : '') + rec(b.text)).join('');
const preview = `<!doctype html>\n<html lang="ru"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Военная травма и ПТСР: проверка блоков T123</title>\n<link rel="stylesheet" href="../../academy-base/v1.css"><!-- на сайте v1 лежит в custom.css Тильды -->
<style>/* как в custom.css на modern-psy.ru */ a { color: inherit !important; } body { margin: 0; background: #f5f5f5; }</style></head><body><div id="allrecords">\n${previewBlocks}</div></body></html>\n`;
await fs.writeFile(new URL('preview.html', out), preview);
await fs.writeFile(new URL('manifest.json', out), JSON.stringify({
  page: 'https://modern-psy.ru/battle-trauma-ptsd',
  pageid: 148764596,
  // Сверено с опубликованной страницей и черновиком Тильды, перенесено и опубликовано 17.12.2026.
  keep: {
    rec6428081701: 'Блок цены. НЕ ТРОГАТЬ: остаётся на странице как есть, между секциями academy и terms.',
    rec2383102831: 'Нативная форма Тильды womens-care (скрыта): в неё отправляет заявку общая форма request-form. Оставить, поставить после faq, перед scripts.',
    rec2382503981: 'Старые стили страницы. Оставить включённым: из него блок цены берёт фон страницы (правило .pa-r[data-battle-trauma-pricing]). Без него полоса цены станет голубоватой (#eff2f9). Остальные его правила привязаны к старым классам и на новые секции не действуют.',
    rec2383104151: 'Старое всплывающее окно с формой (T702, открывается по #form). Новые секции на него не ссылаются; оставить как есть.',
  },
  hide: {
    rec2382503181: 'старые стили, часть 1',
    rec2382503921: 'старые стили, часть 2',
    rec2382504081: 'старый первый экран',
    rec2382504331: 'старый блок «Военная травма — профессиональный вызов»',
    rec2382504391: 'старые «Преимущества программы»',
    rec2382504761: 'старый «Для кого этот курс»',
    rec2382503911: 'старый «Чему вы научитесь»',
    rec2382503581: 'старые «Форматы обучения»',
    rec2382503281: 'старые «Авторы и преподаватели»',
    rec2382703131: 'старая «Программа обучения»',
    rec2382703171: 'старый блок удостоверения',
    rec2382703201: 'старый «Почему выбирают нас»',
    rec2382703291: 'старый скрипт преподавателей (в нём Иона Гусаченко)',
    rec6726405601: 'старые «Гибкие условия оплаты» (заменяет секция terms)',
    rec6726409001: 'старая форма заявки «Занятия начнутся…»',
    rec6726409901: 'старый скрипт формы заявки',
    rec6726414601: 'старые «Ответы на популярные вопросы»',
  },
  // Итоговый порядок: новые блоки 00–12 → блок цены → 13–15 → нативная форма → 16–19.
  order: ['00-styles', '01-styles-blocks', '02-hero … 12-academy', 'rec6428081701', '13-terms', '14-signup', '15-faq', 'rec2383102831', '16-scripts', '17-scene', '18-request-form', '19-seo'],
  files,
}, null, 2) + '\n');
console.log(`Готово: ${sections.length} секций, ${files.length} блоков T123, каждый меньше ${LIMIT} символов.`);
for (const file of files) console.log(`  ${file.file}  ${file.characters}`);
