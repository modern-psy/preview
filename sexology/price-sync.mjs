// Блок цены из CMS: утверждённый блок генератора /pricing (apps/preview/pricing/src, есть только локально).
// Сценарий берёт свежие цены курса sexology из CMS и вставляет в index.html:
//   • сам блок (стили, запасная разметка со снимком цен, скрипт) между метками price:start и price:end;
//   • микроразметку курса между метками price-ld:start и price-ld:end. Блок цены сам переписывает в ней
//     потоки и цены при каждой загрузке свежих цен.
// Раскладка wa-narrow (колонка 64rem, как .sexo-narrow), фон #f5f5f5, якорь #price.
// Копия price-sync.mjs с /teoriya-privyazannosti (10.12.2026). Генератор не правим: пункты «Что входит» по ТЗ лендинга
// и преподаватели для микроразметки заданы ниже, в этом файле (в настройках PAGES.sexology генератора пункты
// старой страницы, преподавателей нет).
// ⛔ Цены, потоки, скидки и рассрочка приходят из CMS. Сценарий из двух карточек («с нуля» и «для психологов»)
// появится сам, когда в CMS заведут потоки 16 марта и 7 сентября. Руками цены не вписывать.
//
// Карточки двух стартов — как на /child-psy (вариант А, правила потоков streams ниже, 11.12.2026 по тексту Дарьи):
//   • поток «с нуля» узнаём по «16 марта» в его названии в CMS («Сексология 16 марта»), остальные потоки —
//     второе правило «для психологов». Если в CMS перенесут дату старта, поправить match и текст шагов здесь;
//   • над списком «Что входит» шаги: базовая психология и сексология. У психологов первый шаг пунктиром
//     «уже есть», второй тот же самый: так видно, почему с нуля дороже; под шагами «Всего N академических часов»;
//   • списки «Что входит» в обеих карточках одинаковые, отличается только строка про диплом.
// Пока в CMS один открытый поток, блок показывает одну обычную карточку с составом includes ниже.
// Тексты можно править здесь, затем из apps/preview: node sexology/price-sync.mjs
// Ссылку на Google Fonts из блока убираем: шрифт Wix Madefor на странице уже есть из общих стилей v1,
// а page.css переключает блок на него.
// Запуск из apps/preview: node sexology/price-sync.mjs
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

const SLUG = 'sexology';
const response = await fetch(`${T.API}/api/public/course/${SLUG}`, {headers: {Accept: 'application/json'}, signal: AbortSignal.timeout(15000)});
if (!response.ok) throw new Error(`CMS ответила ${response.status} для ${SLUG}`);
const course = await response.json();

// Пункты «Что входит» — из ТЗ лендинга (10.12.2026), преподаватели — состав блока «Вас будут обучать практики»
const includes = [
  'Лекции на учебной платформе и практические занятия в Zoom',
  'Практика в тройках и задания после каждого занятия',
  'Супервизии и интервизии: разбор ваших кейсов',
  'Чат группы с комментариями преподавателя',
  'Итоговая аттестация: проектная работа',
  'Диплом о профессиональной переподготовке',
];
const instructors = [
  {name: 'Ксения Белова', jobTitle: 'Клинический психолог, сексолог'},
  {name: 'Борис Пашков', jobTitle: 'Клинический психолог'},
  {name: 'Екатерина Девяткина', jobTitle: 'Консультант в сфере сексуальных отношений'},
  {name: 'Ирина Демченко', jobTitle: 'Психолог, консультант в сфере сексуальных отношений'},
];
const NB = '\u00a0';
const WJ = '\u2060'; // склейка без пробела: время «18:00–20:00» не переносится на тире
const common = includes.slice(0, -1); // всё, кроме строки про диплом
const specialization = {
  title: 'Сексология',
  text: `Полная программа, 300 ак.${NB}ч`,
  note: `с 7 сентября, по вторникам 18:00${WJ}–${WJ}20:30`,
};
const streams = [
  {
    match: '16 марта', name: 'Освоить сексологию с нуля', tag: 'Даже если вы не изучали психологию', anchor: 'price-zero',
    route: [
      {title: 'Базовая психология', text: `4 модуля курса «Психолог-консультант», 417 ак.${NB}ч`, note: `с 16 марта, по вторникам и пятницам 18:00${WJ}–${WJ}20:00`},
      specialization,
    ],
    total: 'Всего 717 академических часов',
    includes: [...common, 'Диплом о профессиональной переподготовке по итогам всего обучения'],
  },
  {
    name: 'Получить новую специализацию', anchor: 'price-psy',
    route: [
      {title: 'Базовая психология', text: 'У вас уже есть базовая психологическая подготовка', done: true},
      specialization,
    ],
    total: 'Всего 300 академических часов',
    includes: [...common, 'Диплом о профессиональной переподготовке'],
  },
];
const lead = 'Программа «Сексология» одна и та же. Если вы раньше не изучали психологию, сначала пройдёте базовый блок, поэтому путь с нуля длиннее и дороже.';
const block = T.assemble({
  css, js, course, slug: SLUG,
  system: 'figure', terms: true, includes, streams, lead,
  layout: 'wa-narrow', background: '#f5f5f5', anchor: 'price', top: 'section', bottom: 'section',
});
const ld = T.assembleLd({course, slug: SLUG, instructors: instructors.map(item => ({...item}))});
for (const problem of [...block.problems, ...ld.problems]) console.warn('⚠️ ', problem);

// Шапку-комментарий генератора (в ней старые Zero-блоки живой страницы) и Google Fonts убираем
const code = block.code
  .replace(/^<!--[\s\S]*?-->\s*/, '')
  .replace(/<link rel="preconnect" href="https:\/\/fonts\.(googleapis|gstatic)\.com"[^>]*>\s*/g, '')
  .replace(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]*>\s*/g, '')
  .trim();
const ldCode = ld.code.replace(/^<!--[\s\S]*?-->\s*/, '').trim();
if (/fonts\.googleapis/.test(code)) throw new Error('в блоке цены осталась ссылка на Google Fonts');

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
console.log(`блок цены обновлён: ${block.scenarioName}, снимок на ${block.snapshotAt}, ${block.length} символов`);
