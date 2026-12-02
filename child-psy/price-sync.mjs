// Блок цены из CMS: утверждённый блок генератора /pricing (apps/preview/pricing/src, есть только локально).
// Сценарий берёт свежие цены курса child-psy из CMS и вставляет в index.html:
//   • сам блок (стили, запасная разметка со снимком цен, скрипт) между метками price:start и price:end;
//   • микроразметку курса между метками price-ld:start и price-ld:end. Блок цены сам переписывает в ней
//     потоки и цены при каждой загрузке свежих цен.
// Раскладка wa-narrow (колонка 64rem, как на /neurodivergence и «Психиатрии для психологов»), фон #f5f5f5, якорь #price.
// Ссылку на Google Fonts из блока убираем: шрифт Wix Madefor на странице уже есть из общих стилей v1,
// а page.css переключает блок на него.
// Запуск из apps/preview: node child-psy/price-sync.mjs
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

const SLUG = 'child-psy';
const response = await fetch(`${T.API}/api/public/course/${SLUG}`, {headers: {Accept: 'application/json'}, signal: AbortSignal.timeout(15000)});
if (!response.ok) throw new Error(`CMS ответила ${response.status} для ${SLUG}`);
const course = await response.json();

// Пункты «Что входит»: в настройках генератора (PAGES в tilda-block.js) страницы child-psy нет, поэтому задаём здесь.
// Только факты этой страницы: часы, формат, практика, итоговая работа, диплом.
const includes = [
  '500 академических часов',
  'Лекции на учебной платформе и практические занятия в Zoom по четвергам',
  'Работа с реальными кейсами в больших и малых группах',
  'Супервизии и интервизии',
  'Итоговый групповой проект тренинга родительских навыков',
  'Диплом о профессиональной переподготовке',
];
// Два старта (правки «Детская психология: старт с нуля», 02.12.2026): у каждого открытого потока своя карточка.
// Поток «с нуля» находится по словам «с нуля» в его названии в CMS, остальные потоки — второе правило.
// Пока в CMS один открытый поток, блок показывает обычную одну карточку с составом includes выше.
// Якоря карточек — для плиток стартов в первом экране.
// «Набор открыт до 23 декабря» сама пропадает после этой даты; набор закрывают статусом потока в CMS.
//
// Вид карточек — вариант А, выбран Дарьей 02.12.2026 (служебная страница вариантов удалена):
//   • названия «Стать детским психологом с нуля» и «Получить новую специализацию», под ними только «Старт …» из CMS;
//   • у карточки «с нуля» ярлык на кромке «Даже если вы не изучали психологию»;
//   • над списком «Что входит» два шага: базовая психология и детская психология. У психологов первый шаг
//     пунктиром «уже есть», второй тот же самый: так видно, почему с нуля дороже;
//   • подводка под заголовком (lead) объясняет то же словами;
//   • список «Что входит» в обеих карточках одинаковый, отличается только строка про диплом.
// Даты и время в шагах — текстом, не из CMS: если поток перенесут, их нужно поправить здесь.
// Тексты можно править здесь, затем node child-psy/price-sync.mjs и node child-psy/build-tilda.mjs.
const NB = '\u00a0';
const WJ = '\u2060'; // склейка без пробела: время «18:00–20:00» не переносится на тире
const common = [
  'Лекции на учебной платформе и практические занятия в Zoom',
  'Работа с реальными кейсами в больших и малых группах',
  'Супервизии и интервизии',
  'Итоговый групповой проект тренинга родительских навыков',
];
const specialization = {
  title: 'Детская психология',
  text: `Полная программа, 500 ак.${NB}ч`,
  note: `с 25 марта 2027, по четвергам 12:00${WJ}–${WJ}15:00`,
};
const streams = [
  {
    match: 'с нуля', name: 'Стать детским психологом с нуля', tag: 'Даже если вы не изучали психологию', anchor: 'price-zero',
    route: [
      {title: 'Базовая психология', text: `3 модуля курса «Психолог-консультант», 426 ак.${NB}ч`, note: `с 9 декабря, по средам и пятницам 18:00${WJ}–${WJ}20:00`},
      specialization,
    ],
    total: 'Всего 926 академических часов',
    includes: [...common, 'Один диплом о профессиональной переподготовке по итогам всего обучения'],
    deadline: {until: '2026-12-23', note: 'цена без повышений'},
  },
  {
    name: 'Получить новую специализацию', anchor: 'price-psy',
    route: [
      {title: 'Базовая психология', text: 'У вас уже есть базовая психологическая подготовка', done: true},
      specialization,
    ],
    total: 'Всего 500 академических часов',
    includes: [...common, 'Диплом о профессиональной переподготовке'],
  },
];
const lead = 'Программа «Детская психология» одна и та же. Если вы раньше не изучали психологию, сначала пройдёте базовый блок, поэтому путь с нуля длиннее и дороже.';
const block = T.assemble({
  css, js, course, slug: SLUG,
  system: 'figure', terms: true, includes, streams, lead,
  layout: 'wa-narrow', background: '#f5f5f5', anchor: 'price', top: 'section', bottom: 'section',
});
// В CMS у курса только Прилепский, поэтому для разметки берём преподавателей со страницы
const ld = T.assembleLd({
  course, slug: SLUG,
  instructors: [
    {name: 'Никита Прилепский', jobTitle: 'Преподаватель'},
    {name: 'Александр Шувалов', jobTitle: 'Преподаватель'},
    {name: 'Оксана Грачёва', jobTitle: 'Преподаватель'},
  ],
});
for (const problem of [...block.problems, ...ld.problems]) console.warn('⚠️ ', problem);

// Шапку-комментарий генератора (в ней старые Zero-блоки живой страницы) и Google Fonts убираем.
// Предупреждение «⛔ СТОП» для агентов и фрилансеров остаётся в начале блока, как на /act.
const warn = (block.code.match(/^<!-- ⛔[\s\S]*?-->/) || [''])[0];
const code = ((warn ? warn + '\n' : '') + block.code.replace(/^(?:<!--[\s\S]*?-->\s*)+/, ''))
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
