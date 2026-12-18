"""Сборка блоков T123. Контент правим в index.html, стили и логику — рядом с ним.

Запуск из apps/preview: python3 trauma-ptsd/build-tilda.py
Перед сборкой, если менялись цены в CMS или общий компонент формы:
  node trauma-ptsd/price-sync.mjs         блок цены и микроразметка курса из генератора /pricing (метки price и price-ld)
  node trauma-ptsd/request-form-sync.mjs  форма заявки из общего компонента request-form (метки request-form)
Блок цены (11-pricing) идёт в пакет как есть, без обёртки страницы: это готовый блок генератора, руками его не править.
"""
from pathlib import Path
from html.parser import HTMLParser
import re
import json

ROOT = Path(__file__).resolve().parent
OUT = ROOT / 'tilda'
OUT.mkdir(exist_ok=True)
source = (ROOT / 'index.html').read_text()
css = (ROOT / 'style.css').read_text()
js = (ROOT / 'script.js').read_text()
# Копии общего компонента формы заявки и стилей её заголовка (кладёт request-form-sync.mjs)
request_form_css = (ROOT / 'request-form.css').read_text()
request_form_js = (ROOT / 'request-form.js').read_text()
heading_css = (ROOT / 'section-heading.css').read_text()

# Блок цены и микроразметка курса — готовый код генератора между метками. Вырезаем их до разбора секций:
# блок цены идёт отдельным T123 как есть, микроразметка — отдельным файлом.
def take(name):
    global source
    match = re.search(r'<!-- ' + name + r':start[^>]*-->([\s\S]*?)<!-- ' + name + r':end -->', source)
    assert match, f'index.html: нет меток {name}, сначала запустить price-sync.mjs'
    source = source.replace(match.group(0), '')
    return match.group(1).strip()
price_block = take('price')
price_ld = take('price-ld')
assert price_block.startswith('<!-- ⛔⛔⛔ СТОП') and 'data-price-auto' in price_block and 'data-course="trauma-ptsd"' in price_block, 'блок цены не из генератора: запустить price-sync.mjs'
assert price_ld.startswith('<!-- ⛔⛔⛔ СТОП') and 'data-price-auto-ld="trauma-ptsd"' in price_ld, 'микроразметка не из генератора: запустить price-sync.mjs'
assert 'data-price-auto' not in source and 'price-auto_' not in source, 'вне меток price остался код блока цены'

class Sections(HTMLParser):
    def __init__(self, text):
        super().__init__(convert_charrefs=False)
        self.offsets = [0]
        for line in text.splitlines(keepends=True):
            self.offsets.append(self.offsets[-1] + len(line))
        self.sections = []
        self.depth = 0
    def position(self):
        line, column = self.getpos()
        return self.offsets[line - 1] + column
    def handle_starttag(self, tag, attrs):
        if tag == 'section':
            if self.depth == 0:
                self.start = self.position()
                self.attrs = dict(attrs)
            self.depth += 1
    def handle_endtag(self, tag):
        if tag == 'section':
            self.depth -= 1
            if self.depth == 0:
                self.sections.append((self.attrs, source[self.start:self.position() + len('</section>')]))

parser = Sections(source)
parser.feed(source)
names = ['Первый экран и особенности программы', 'Кому подойдёт курс',
         'Когда отдельных техник недостаточно', 'До и после курса',
         'Результаты обучения', 'Программа курса', 'Преподаватели',
         'Удостоверение', 'Об Академии',
         'Форма заявки', 'Условия оплаты', 'Частые вопросы']
# Стоимость курса — не секция страницы, а блок цены генератора (11-pricing, ниже)
assert len(parser.sections) == len(names) == 12
files = []
def write(name, text, title):
    assert len(text) < 65000, (name, len(text))
    (OUT / name).write_text(text)
    files.append({'file': name, 'title': title, 'characters': len(text)})
    return text

# Подключения из исходного HTML сохраняем один раз на всю страницу.
links = re.findall(r'<link\b[^>]*>', source)
links = [link for link in links if 'href="./' not in link]
cut = css.index('\n.trauma-page {')
styles_a = write('00-styles-base.html', '<!-- ОБЩИЕ СТИЛИ 1/2. Первый T123, один раз на странице. -->\n' + '\n'.join(links) + '\n<style>\n' + css[:cut] + '\n</style>\n', 'Общие стили 1/2')
styles_b = write('01-styles-page.html', '<!-- ОБЩИЕ СТИЛИ 2/2. Второй T123, один раз на странице. -->\n<style>\n' + css[cut:] + '\n/* Обёртки отдельных секций не должны получать высоту целого экрана. */\n.academy-page[data-trauma-block] { min-height: 0; }\n</style>\n', 'Общие стили 2/2')
blocks = []
section_blocks = []
number = 2
for index, ((attrs, markup), title) in enumerate(zip(parser.sections, names), 1):
    slug = attrs['class'].split()[0].removeprefix('section_')
    if slug == 'lead-form':
        # Блок цены генератора — между «Об Академии» и формой, как на превью. Как есть, без обёртки страницы.
        blocks.append(write(f'{number:02d}-pricing.html', price_block + '\n', 'Стоимость курса (блок цены из CMS, генератор /pricing)'))
        number += 1
    anchor = ' id="main-content" tabindex="-1"' if index == 1 else ''
    # Форме заявки нужны стили общего компонента и его заголовка: кладём их в тот же T123
    style = f'<style>\n{heading_css.strip()}\n{request_form_css.strip()}\n</style>\n' if slug == 'lead-form' else ''
    # Номер в комментарии — как у блоков на сайте (на единицу меньше номера файла), чтобы не менять блоки зря
    text = f'<!-- СЕКЦИЯ {number - 1:02d}: {title}. Вставить целиком в отдельный T123. -->\n{style}<div class="main-wrapper academy-page trauma-page" data-trauma-block="{slug}"{anchor}>\n{markup}\n</div>\n'
    section_blocks.append(write(f'{number:02d}-{slug}.html', text, title))
    blocks.append(section_blocks[-1])
    number += 1
assert number == 15

# Tilda размещает T123 внутри #allrecords. Инициализация должна видеть все секции.
old_roots = ['const page = document.querySelector(".academy-page");', "const page = document.querySelector('[data-page=\"trauma-therapy\"], .trauma-page');"]
assert js.count(old_roots[0]) == 1 and js.count(old_roots[1]) == 1
for old in old_roots:
    js = js.replace(old, 'const page = document.querySelector("[data-trauma-block]")?.closest("#allrecords") || document.body;')
for selector in ['[data-cta-grid]', '[data-accordion]', '[data-academy-slider]']:
    js = js.replace(f'page.querySelectorAll("{selector}")', f'page.querySelectorAll("[data-trauma-block] {selector}")')
js = js.replace('!link ||', '!link ||\n      !link.closest("[data-trauma-block]") ||')
external = re.findall(r'<script\s+src="https://[^\"]+"\s+defer></script>', source)
external = [tag.replace(' defer', '') for tag in external]
# Если T123 выполняется до окончания парсинга страницы, ждём весь DOM.
runtime = '\n'.join(external) + '\n<script>\n(() => {\nconst initialize = () => {\n' + js + '\n};\nif (document.readyState === "loading") {\n  document.addEventListener("DOMContentLoaded", initialize, { once: true });\n} else {\n  initialize();\n}\n})();\n</script>\n'
scripts = write('15-scripts.html', '<!-- ОБЩИЕ СКРИПТЫ. После всех секций, перед нативной формой Tilda «trauma-therapy». -->\n' + runtime, 'Общие скрипты')

# Скрипт формы заявки: в Тильду без комментариев на отдельных строках (request-form.md), код не трогаем
request_form_js = re.sub(r'^[ \t]*/\*(?:(?!\*/)[\s\S])*\*/[ \t]*\n', '', request_form_js, flags=re.M)
request_form_js = re.sub(r'^[ \t]*//.*\n', '', request_form_js, flags=re.M).strip()
form_script = write('16-request-form-script.html', '<!-- СКРИПТ ФОРМЫ ЗАЯВКИ (общий компонент request-form). Отдельный T123 сразу после нативной формы Tilda «trauma-therapy». -->\n<script>\n' + request_form_js + '\n</script>\n', 'Скрипт формы заявки')

# Микроразметка курса из генератора. Ставить только вместе с правкой head страницы: там сейчас свои Course
# и CourseInstance с тем же адресом #course (цена 65 000 ₽, поток 24 ноября), их нужно убрать, иначе курс опишется дважды.
seo = write('17-seo-course.html', '<!-- МИКРОРАЗМЕТКА КУРСА (генератор /pricing, блок цены сам переписывает в ней потоки и цены). Последний T123.\n     Ставить только вместе с правкой head: убрать оттуда Course и CourseInstance с адресом #course. -->\n' + price_ld + '\n', 'Микроразметка курса (только вместе с правкой head)')

preview = '<!doctype html>\n<html lang="ru"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Терапия травмы — проверка блоков T123</title></head><body><div id="allrecords">\n'
for block in [styles_a, styles_b, *blocks, scripts, form_script, seo]:
    preview += '<div class="t-rec"><div class="t123"><div class="t-container_100"><div class="t-width t-width_100">\n' + block + '</div></div></div></div>\n'
preview += '</div></body></html>\n'
(OUT / 'preview.html').write_text(preview)
(OUT / 'manifest.json').write_text(json.dumps(files, ensure_ascii=False, indent=2) + '\n')
# Секции сохраняются дословно; уникальные ID не теряются и не дублируются.
original_ids = re.findall(r'\bid="([^"]+)"', source)
export_ids = re.findall(r'\bid="([^"]+)"', ''.join(section_blocks))
assert sorted(original_ids) == sorted(export_ids)
assert len(export_ids) == len(set(export_ids))
assert 'id="registration"' in price_block, 'у блока цены нет якоря #registration: на него ведут кнопки страницы'
assert 'data-tilda-form-name="trauma-therapy"' in ''.join(section_blocks), 'форма заявки не отправляет в нативную форму trauma-therapy'
print(f'Готово: {len(section_blocks)} секций, блок цены, 2 блока стилей, скрипты страницы и формы, микроразметка. ID сохранены, каждый T123 меньше 65 000 символов.')
