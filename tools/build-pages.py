"""Собирает страницы сайта (главная, ОГЭ, ЕГЭ, цены, калькулятор, отзывы, политика) из кусков в tools/pages/.

    python -X utf8 tools/build-pages.py

Шапка, подвал, окна, заявка и спрайт у этих страниц общие: правятся в tools/pages/_*.html, а готовые
html/*.html перезаписываются. Кабинет и панель управления этим скриптом не собираются.
Куски страницы: в начале комментарии title, description, css (доп. стиль), exam (oge|ege: что выбрано в
заявке и калькуляторе), calc-title; в тексте места {{header}}, {{orbit}}, {{formats}}, {{steps}},
{{calc}}, {{lead}}, {{reviews:N}} (карточками) и {{reviews:N:list}} (строками), {{ege_scale}}.
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PAGES = ROOT / "tools" / "pages"
SITE_PAGES = ["index.html", "oge.html", "ege.html", "ceny.html", "kalkulyator.html", "otzyvy.html", "politika.html"]

# Совпадает со шкалой в js/calc.js: индекс массива это первичный балл. Опорные точки по решениям комиссии
# Рособрнадзора: 10 = 24, 15 = 36, 40 = 73, 50 = 100.
EGE_SCALE = [
    0, 3, 5, 8, 10, 12, 15, 17, 20, 22, 24, 27, 29, 32, 34, 36, 37, 39, 40, 42, 43, 45, 46, 48, 49, 51,
    52, 54, 55, 57, 58, 60, 61, 63, 64, 66, 67, 69, 70, 72, 73, 75, 78, 81, 83, 86, 89, 91, 94, 97, 100,
]

ORBIT = """    <svg class="page-head__orbit" viewBox="0 0 1020 440" aria-hidden="true">
      <path class="page-head__orbit-line" transform="rotate(-9 500 220)" d="M458.2 409.3 A480 190 0 1 1 956.5 161.3"/>
      <path class="page-head__star" d="M968.4 89.6 C972 117.6 976 121.6 1004.4 125.6 C976 129.6 972 133.6 968.4 161.6 C964.8 133.6 960.8 129.6 932.4 125.6 C960.8 121.6 964.8 117.6 968.4 89.6Z"/>
    </svg>"""
# Длинный заголовок в две строки овал обводит плохо (уходит в шапку), ему остаётся звезда из логотипа.
SPARK = """    <svg class="page-head__spark" viewBox="0 0 60 60" aria-hidden="true">
      <path class="page-head__star" d="M30 0 C33 24 36 27 60 30 C36 33 33 36 30 60 C27 36 24 33 0 30 C24 27 27 24 30 0Z"/>
    </svg>"""


def part(name):
    return (PAGES / f"_{name}.html").read_text(encoding="utf-8").rstrip("\n")


def reviews(count, as_list=False):
    # Все отзывы лежат в _reviews.html, страница берёт первые count; окно переписки там же, после списка.
    # as_list: список строками (reviews--list) вместо сетки карточек.
    kept = 0

    def keep(match):
        nonlocal kept
        kept += 1
        return match[0] if kept <= count else ""
    html = re.sub(r' *<li class="review".*?</li>\n', keep, part("reviews"), flags=re.S)
    if kept < count:
        raise SystemExit(f"в _reviews.html {kept} отзывов, а нужно {count}")
    if as_list:
        html = html.replace('<ul class="reviews"', '<ul class="reviews reviews--list"')
    return html


def ege_scale():
    cells = "\n".join(
        f'            <li class="scale__cell" data-scale-primary="{primary}"><span class="scale__primary">{primary}</span>'
        f'<span class="scale__score">{score}</span></li>'
        for primary, score in enumerate(EGE_SCALE)
    )
    return f'          <ol class="scale__table">\n{cells}\n          </ol>'


def build(name, sprite):
    source = (PAGES / name).read_text(encoding="utf-8")
    meta = dict(re.findall(r"<!-- ([a-z-]+): (.*?) -->\n", source))
    body = re.sub(r"<!-- [a-z-]+: .*? -->\n", "", source)
    exam = meta.get("exam", "ege")
    checked = {
        "{{oge_checked}}": " checked" if exam == "oge" else "",
        "{{ege_checked}}": " checked" if exam == "ege" else "",
    }

    header = part("header")
    header = header.replace(f'class="header__link" href="{name}"', f'class="header__link header__link--current" href="{name}" aria-current="page"')
    dialogs = part("dialogs").replace(f'class="sheet__option" href="{name}"', f'class="sheet__option sheet__option--current" href="{name}" aria-current="page"')

    blocks = {
        "{{header}}": header,
        "{{formats}}": part("formats"),
        "{{steps}}": part("steps"),
        "{{calc}}": part("calc").replace("{{calc_title}}", meta.get("calc-title", "Сколько баллов выйдет")),
        "{{lead}}": part("lead"),
        "{{ege_scale}}": ege_scale(),
    }
    # Овал обводит заголовок страницы, поэтому стоит с ним в одной обёртке.
    def heading(match):
        word = "page-head__title--word" in match[1]
        modifier = " page-head__heading--word" if word else ""
        return f'    <div class="page-head__heading{modifier}">\n{ORBIT if word else SPARK}\n{match[1]}\n    </div>'
    body = re.sub(r"\{\{orbit\}\}\n(\s*<h1.*?</h1>)", heading, body, flags=re.S)
    for key, value in blocks.items():
        body = body.replace(key, value)
    body = re.sub(r"\{\{reviews:(\d+)(:list)?\}\}", lambda m: reviews(int(m[1]), bool(m[2])), body)

    css = "\n".join(f'  <link rel="stylesheet" href="../css/{css_name}.css">'
                    for css_name in meta.get("css", "pages").split())
    page = (part("layout")
            .replace("{{title}}", meta["title"])
            .replace("{{description}}", meta["description"])
            .replace("{{css}}", css)
            .replace("{{sprite}}", sprite)
            .replace("{{content}}", body.strip("\n"))
            .replace("{{footer}}", part("footer"))
            .replace("{{dialogs}}", dialogs))
    for key, value in checked.items():
        page = page.replace(key, value)
    leftover = re.findall(r"\{\{[a-z_:0-9]+\}\}", page)
    if leftover:
        raise SystemExit(f"{name}: не заполнено {leftover}")
    (ROOT / "html" / name).write_bytes((page + "\n").encode("utf-8"))
    print(name)


def main():
    sprite = (ROOT / "tools" / "sprite.html").read_text(encoding="utf-8").strip()
    for name in SITE_PAGES:
        build(name, sprite)


if __name__ == "__main__":
    main()
