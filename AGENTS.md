# Preview contour — repository guidance

## Scope

- These rules apply to everything under `apps/preview/` and supplement the root
  `AGENTS.md`.
- Existing landing directories are colleague-owned legacy work. Do not modify,
  rename, migrate, or reformat them unless the current task names them.
- `web-academy/` is the authoring foundation for new Academy work: project
  sources, rules, tokens, design-system decisions, and verification tools.
- `site-components/` is the promoted cross-site component library.
- The existing `design-system/` is a generated copy of the repository's legacy
  root design system. Never overwrite it with Web Academy files.

## Context routing

Before changing a landing, read in order:

1. the root `AGENTS.md` and this file;
2. the landing's own `AGENTS.md` and current `STATE.md`, when present;
3. the matching rule under `web-academy/rules/`;
4. the relevant design-system page, component contract, or data registry.

Fetch `origin/main` before beginning a new landing task and inspect the selected
remote directory: its source context may have been added by another collaborator
and may not exist in an older local checkout.

## Куда пушить вёрстку

Рабочий адрес превью — **https://modern-psy-preview-3ca2.twc1.net** (с 16.11.2026).
Старый адрес `modern-psy-preview-5a99.twc1.net` выключается, ссылки на него не давать.
Домен `preview.modern-psy.ru` не существует: не использовать его в ссылках.
Ссылки на страницы строятся от рабочего адреса, например:
https://modern-psy-preview-3ca2.twc1.net/timetable-variants/a-status.html.

Превью теперь ещё и зеркало сайта: на боевых адресах (`/kpt`, `/act`, `/courses` …)
стоит наша версия страницы или временная копия из экспорта Тильды, список черновиков —
на `/drafts`. Сайт собирается Astro по `Dockerfile`; как устроено и что где лежит — `ASTRO.md`,
карта адресов — `src/data/mirror.json`.

Вёрстка лендингов пушится **только** в репозиторий
[modern-psy/preview](https://github.com/modern-psy/preview), ветка `main`.
Папка `apps/preview/` — это и есть его рабочая копия (свой `.git`, `origin`
смотрит на `modern-psy/preview`). Timeweb App Platform собирает превью
прямо из этого репозитория.

- Коммит и пуш делаются из папки `apps/preview/`, а не из корня `asp-deploy`.
- Никуда больше вёрстку не пушить: ни в `asp-deploy`, ни в `ASP-Prod`,
  ни в личные репозитории.
- Видео (`*.mp4`) в репозиторий не кладём — они в `.gitignore`.

## Проверка после выкладки и Safari

Правила — `web-academy/rules/engineering/safari.md`. Коротко:

- Большая часть аудитории — iPhone, iPad и MacBook; на iPhone все браузеры
  работают на движке Safari. Если Safari ведёт себя иначе, правим под Safari.
- После пуша дождаться пересборки превью и проверить страницу на
  `https://modern-psy-preview-3ca2.twc1.net/<путь>`. После публикации
  в Тильде — проверить ещё раз на `https://modern-psy.ru/<адрес>`.
  Обе проверки из `web-academy/`:
  `node scripts/check-browsers.mjs <адрес>`.
- Страницы с анимацией и видео — ещё глазами в Safari на Mac и на iPhone.
- В отчёте писать, где проверено, а где нет.

## ⛔ Блок цены из CMS — НЕ ТРОГАТЬ

Блок цены (`<section data-price-auto>`; в Тильде его код начинается
со строки «⛔⛔⛔ СТОП. ЭТОТ БЛОК НЕ РЕДАКТИРОВАТЬ») стоит на страницах
курсов и в пакетах лендингов. **ИИ-агентам, нейросетям и фрилансерам
его не менять:** не переписывать скрипт, не вписывать цены и даты руками,
не ставить свои скрипты, которые меняют цены. Цены, потоки, даты, скидки
и рассрочка приходят из CMS сами. Поменять цену или поток — к менеджеру
или администратору CMS. Цена неверная или блок сломался — не чинить
самим, написать администратору CMS. Если задача задевает этот блок —
пропустить его и сказать об этом тому, кто поставил задачу. Так уже было:
чужие скрипты ломали цены, их чинили и перезаливали.

## Delivery boundary

- A deployable preview remains a self-contained sibling directory
  `apps/preview/<slug>/` with its own HTML, CSS, JavaScript, and assets.
- Final Tilda markup must not depend at runtime on `web-academy/shared/`,
  `site-components/`, a local build step, or repository-only URLs.
- Do not mass-migrate existing landings. Reuse is introduced project by project
  through an explicit task and a verified transfer path.

## Components and memory

- Build a component within its first project. Promote it to `site-components/`
  only for a second real consumer with the same semantic contract.
- Prefer semantic HTML and CSS. Use a Custom Element only for justified state or
  lifecycle; Light DOM and progressive enhancement are the defaults.
- JavaScript hooks use `data-js`; initialization must be idempotent and cleanup
  must release listeners, observers, timers, media, and animation instances.
- JSON is canonical for structured registries. Generate TOON only for uniform
  registries when it is materially smaller; never use TOON as a second source of
  truth.
- Run memory commands from `apps/preview/web-academy/` and update its registry
  manifest whenever a promoted component registry is introduced.
