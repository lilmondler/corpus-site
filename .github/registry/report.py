#!/usr/bin/env python3
"""Отчёт со статистикой базы «Enquêtes en cours» в PDF, по одному на язык.

    python site/registry/report.py --data site/static/enquetes/data --fonts site/static/fonts \\
        --out site/static/enquetes/rapport

Заодно рисует картинки: apercu-<язык>.png (её видно, когда страницу отправляют ссылкой) и
affiche-<язык>.png (вертикальная, чтобы приложить к записи).

Все числа считаются из тех же файлов данных, что и страница: в тексте нет ни одной цифры, вписанной руками.
HTML собирает эта программа (только стандартная библиотека), в PDF его печатает Google Chrome.
"""

# ruff: noqa: E501
from __future__ import annotations

import argparse
import datetime as dt
import html
import json
import os
import shutil
import subprocess
import sys
import tempfile
import tomllib
from collections import Counter
from itertools import combinations
from pathlib import Path

HERE = Path(__file__).resolve().parent
COLORS = {"these": "#2546a8", "projet": "#7f9bea", "enquete": "#e0653f", "centre": "#2546a8"}
MONTHS = {
    "fr": "janvier février mars avril mai juin juillet août septembre octobre novembre décembre".split(),
    "en": "January February March April May June July August September October November December".split(),
    "ru": "января февраля марта апреля мая июня июля августа сентября октября ноября декабря".split(),
}
TEXT = {
    "fr": {
        "title": "La sociologie en cours",
        "place": "France",
        "lead": "Ce que montre la liste : sujets, lieux, laboratoires, enquêtes.",
        "state": "Données du {date}",
        "kinds": {
            "these": "thèses en préparation, inscrites à partir de 2021",
            "projet": "projets financés",
            "enquete": "enquêtes statistiques",
            "labo": "laboratoires",
        },
        "legend": {"these": "thèses", "projet": "projets financés", "enquete": "enquêtes statistiques"},
        "keys": "À retenir",
        "k_theme": "Thème le plus fréquent",
        "k_theme_v": "{a}, dans {p} des recherches",
        "k_up": "Thème qui progresse le plus",
        "k_up_v": "{a} : {x} des thèses commencées en {y1}, {z} de celles commencées en {y2}",
        "k_pair": "Croisement le plus fréquent",
        "k_pair_v": "{a} + {b}, {n} recherches",
        "k_place": "Première ville",
        "k_place_v": "{a}, {p} des thèses dont la ville est connue",
        "k_lab": "Laboratoire le plus cité",
        "k_lab_v": "{a}, {n} thèses",
        "themes": "Les sujets",
        "themes_l": "Nombre de recherches par thème. Une recherche peut compter dans deux ou trois thèmes : les pourcentages ne s’additionnent pas.",
        "trend": "Ce qui monte, ce qui baisse",
        "trend_l": "Part de chaque thème dans les thèses commencées en {y1} et en {y2}. Certaines thèses de {y1} sont déjà soutenues et ne figurent plus ici : un petit écart ne prouve rien.",
        "pairs": "Les sujets qui se croisent",
        "pairs_l": "Les couples de thèmes qui apparaissent le plus souvent ensemble.",
        "years": "Les thèses en cours, par année d’inscription",
        "years_l": "Ce n’est pas le nombre d’inscriptions de chaque année : les thèses soutenues ou abandonnées ont quitté la liste.",
        "places": "Les villes",
        "places_l": "Thèses en préparation, d’après l’établissement d’inscription.",
        "orgs": "Les établissements",
        "orgs_l": "Thèses en préparation.",
        "labs": "Les laboratoires",
        "labs_l": "Les laboratoires indiqués le plus souvent dans les fiches de thèse. Une partie des fiches n’en indique aucun.",
        "surveys": "Les enquêtes statistiques qui commencent en {y}",
        "surveys_l": "L’année est celle où l’avis du Cnis prend effet, pas forcément celle de la collecte.",
        "sources": "Les sources",
        "method": "Comment lire ces chiffres",
        "method_t": [
            "Les données viennent de registres publics et de pages officielles d’organismes. La liste est large, mais elle n’est pas exhaustive : il manque les mémoires de master, les recherches sans financement dédié et une grande partie des contrats.",
            "Les thèmes sont attribués d’après les mots du titre et les mots-clés, sans IA. Une erreur est possible.",
            "Une thèse abandonnée peut rester « en préparation » dans le registre national.",
            "Aucun nom de personne n’est repris.",
        ],
        "src": {
            "theses": "theses.fr (Abes)",
            "cnis": "Conseil national de l’information statistique",
            "anr": "Agence nationale de la recherche, via scanR",
            "horizon": "Horizon Europe et Horizon 2020",
            "iresp": "Institut pour la recherche en santé publique",
            "manuel": "Listes relevées à la main (ANR 2026, Institut Robert Badinter, ONPE, Drees, laboratoires)",
        },
        "entries": "entrées",
        "url": "moncorpus.fr/enquetes",
        "foot": "Corpus · La sociologie en cours · {date}",
    },
    "en": {
        "title": "Sociology under way",
        "place": "United States, Canada, United Kingdom, Australia",
        "lead": "What the list shows: topics, countries, institutions, surveys.",
        "state": "Data as of {date}",
        "kinds": {
            "projet": "funded projects",
            "these": "doctoral projects, United Kingdom",
            "enquete": "national surveys",
        },
        "legend": {"these": "doctoral projects", "projet": "funded projects", "enquete": "national surveys"},
        "keys": "Key points",
        "k_theme": "Most frequent topic",
        "k_theme_v": "{a}, in {p} of studies",
        "k_pair": "Most frequent pair",
        "k_pair_v": "{a} + {b}, {n} studies",
        "k_place": "Most entries",
        "k_place_v": "{a}, {p} of all studies",
        "k_org": "Institution with most entries",
        "k_org_v": "{a}, {n} studies",
        "themes": "Topics",
        "themes_l": "Number of studies per topic. One study can count under two or three topics, so the shares do not add up to 100%.",
        "pairs": "Topics that meet",
        "pairs_l": "The pairs of topics that appear together most often.",
        "places": "Countries",
        "places_l": "The registers differ: Canada publishes whole competitions, Australia only a few entries. These numbers do not compare the size of sociology in each country.",
        "orgs": "Institutions",
        "orgs_l": "Studies per lead institution, all types.",
        "polls": "National surveys of people and households",
        "years": "Studies by start year",
        "years_l": "Only studies still under way. Those that have finished have left the list.",
        "sources": "Sources",
        "method": "How to read these numbers",
        "method_t": [
            "The data comes from public registers and official web pages. The list is wide, but it is not complete: research without a public grant is rarely in any register.",
            "Topics are assigned from the words in the title, without AI. Mistakes are possible.",
            "For Canada we select projects by the words in their titles, because the council does not publish the discipline.",
            "No personal names are included.",
        ],
        "src": {
            "nsf": "National Science Foundation, United States",
            "ukri": "Gateway to Research (UKRI), United Kingdom",
            "sshrc": "Social Sciences and Humanities Research Council, Canada",
            "manuel": "Added by hand (Nuffield Foundation, national surveys, Australia)",
        },
        "entries": "entries",
        "url": "moncorpus.fr/en/enquetes",
        "foot": "Corpus · Sociology under way · {date}",
    },
    "ru": {
        "title": "Что изучают социологи",
        "place": "Россия, Беларусь, Казахстан, Армения, Кыргызстан",
        "lead": "Что видно в открытых источниках: темы, организации, годы.",
        "state": "Данные на {date}",
        "kinds": {
            "projet": "проекты с грантами РНФ",
            "enquete": "регулярные опросы",
            "centre": "исследовательские центры",
        },
        "legend": {"projet": "проекты с грантами", "enquete": "регулярные опросы", "centre": "центры"},
        "keys": "Главное",
        "k_theme": "Самая частая тема",
        "k_theme_v": "{a}, {p} исследований",
        "k_pair": "Чаще всего вместе",
        "k_pair_v": "{a} + {b}, исследований: {n}",
        "k_org": "Больше всего проектов",
        "k_org_v": "{a}, проектов: {n}",
        "themes": "Темы",
        "themes_l": "Число исследований по темам. Одно исследование может попасть в две или три темы, поэтому проценты не складываются.",
        "pairs": "Темы, которые встречаются вместе",
        "pairs_l": "Самые частые пары тем.",
        "orgs": "Организации",
        "orgs_l": "Число проектов.",
        "polls": "Регулярные опросы и центры",
        "years": "Проекты по году начала",
        "years_l": "Только те, что идут сейчас. Завершённые ушли из списка.",
        "sources": "Источники",
        "method": "Как читать эти цифры",
        "method_t": [
            "Данные взяты из открытых источников. Список неполный: в него входят проекты Российского научного фонда и записи, добавленные вручную.",
            "Темы расставлены по словам в названии, без ИИ. Возможны ошибки.",
            "Имён людей в отчёте нет.",
        ],
        "src": {
            "rscf": "Российский научный фонд",
            "manuel": "Добавлено вручную: сайты институтов и центров",
        },
        "entries": "записей",
        "url": "moncorpus.fr/ru/enquetes",
        "foot": "Corpus · Что изучают социологи · {date}",
    },
}
PLACE = {"US": "United States", "CA": "Canada", "GB": "United Kingdom", "AU": "Australia"}
CSS = """
@page { size: A4; margin: 0 }
* { box-sizing: border-box; margin: 0; padding: 0 }
body { font: 400 10.5pt/1.5 Onest, sans-serif; color: #1a1917; -webkit-print-color-adjust: exact }
.page { width: 210mm; height: 297mm; padding: 18mm 18mm 20mm; position: relative; background: #fafaf8;
  break-after: page; overflow: hidden }
.page:last-child { break-after: auto }
.foot { position: absolute; left: 18mm; right: 18mm; bottom: 9mm; display: flex; justify-content: space-between;
  font-size: 8pt; color: #6e6a63 }
h1 { font-weight: 700; font-size: 40pt; line-height: 1.04; letter-spacing: -.03em }
h2 { font-weight: 700; font-size: 19pt; line-height: 1.15; letter-spacing: -.02em; margin-bottom: 2mm }
.sub { color: #5c5852; margin-bottom: 6mm; max-width: 150mm }
section + section, .two + section { margin-top: 11mm }
.two section + section { margin-top: 0 }
.cover { padding: 0 }
.top { background: #0f0e0d; color: #fff; padding: 18mm 18mm 15mm }
.top svg { height: 11mm; width: auto; display: block; margin-bottom: 26mm }
.top p { color: #a9a59e; font-size: 12.5pt; margin-top: 6mm; max-width: 130mm }
.top .when { font-size: 10pt; margin-top: 10mm }
.big { display: flex; gap: 6mm; padding: 11mm 18mm 0 }
.big div { flex: 1; border-top: .5mm solid #1a1917; padding-top: 3mm }
.big b { display: block; font-size: 27pt; line-height: 1.1; letter-spacing: -.02em }
.big span { color: #5c5852; font-size: 9pt; line-height: 1.35; display: block }
.keys { padding: 11mm 18mm 0 }
.keys dl { border-top: .2mm solid #d6d2ca }
.keys dl div { display: flex; gap: 6mm; padding: 2.6mm 0; border-bottom: .2mm solid #d6d2ca }
.keys dt { flex: 0 0 52mm; color: #5c5852 }
.keys dd { font-weight: 600 }
.bars { display: grid; gap: 1.7mm }
.bar { display: grid; grid-template-columns: 62mm 1fr 25mm; gap: 4mm; align-items: center }
.bar i { display: flex; height: 4.4mm; gap: .3mm }
.bar i span { height: 100% }
.bar i span:last-child { border-radius: 0 1mm 1mm 0 }
.bar b { font-weight: 600; text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap }
.bar b small { font-weight: 400; color: #6e6a63; font-size: 8.5pt }
.legend { display: flex; gap: 7mm; font-size: 9pt; color: #5c5852; margin-bottom: 4mm }
.legend i { display: inline-block; width: 2.6mm; height: 2.6mm; border-radius: 50%; margin-right: 2mm }
.two { display: grid; grid-template-columns: 1fr 1fr; gap: 11mm }
.two .bar { grid-template-columns: 38mm 1fr 12mm; gap: 2.5mm; font-size: 9.5pt; line-height: 1.25 }
.cols { display: flex; align-items: flex-end; gap: 5mm; height: 47mm }
.cols div { flex: 1; text-align: center; font-size: 9.5pt; color: #5c5852 }
.cols b { display: block; color: #1a1917 }
.cols i { display: block; background: #2546a8; border-radius: 1mm 1mm 0 0; margin: 1mm 0 1.5mm }
.list { border-top: .2mm solid #d6d2ca }
.list div { display: flex; justify-content: space-between; gap: 6mm; padding: 1.55mm 0;
  border-bottom: .2mm solid #d6d2ca; line-height: 1.35 }
.list span { color: #5c5852; text-align: right; flex: none }
.trend .bar { grid-template-columns: 62mm 1fr 36mm }
.trend svg { display: block; width: 100%; height: 4.6mm; overflow: visible }
ul { list-style: none; display: grid; gap: 2mm }
li { padding-left: 5mm; position: relative }
li::before { content: ""; position: absolute; left: 0; top: 2.5mm; width: 2.2mm; height: .4mm; background: #2546a8 }
"""


def esc(value) -> str:
    return html.escape(str(value))


def number(n: int, lang: str) -> str:
    return f"{n:,}".replace(",", "," if lang == "en" else "\u202f")


def percent(part: float, whole: float, lang: str) -> str:
    share = round(100 * part / whole) if whole else 0
    return f"{share}%" if lang == "en" else f"{share}\u00a0%"


def long_date(iso: str, lang: str) -> str:
    day = dt.date.fromisoformat(iso)
    first = "1er" if lang == "fr" and day.day == 1 else day.day
    return f"{first} {MONTHS[lang][day.month - 1]} {day.year}"


def bar(label: str, parts: list[tuple[int, str]], top: int, value: str) -> str:
    spans = "".join(
        f'<span style="width:{100 * n / top:.2f}%;background:{color}"></span>' for n, color in parts if n
    )
    return f'<div class="bar"><span>{esc(label)}</span><i>{spans}</i><b>{value}</b></div>'


def simple_bars(rows: list[tuple[str, int]], lang: str, color: str = "#2546a8") -> str:
    top = max((n for _, n in rows), default=1)
    return (
        '<div class="bars">' + "".join(bar(a, [(n, color)], top, number(n, lang)) for a, n in rows) + "</div>"
    )


def faces(fonts: Path) -> str:
    return "".join(
        f"@font-face{{font-family:Onest;font-weight:100 900;src:url('{(fonts / name).resolve().as_uri()}');"
        f"unicode-range:{span}}}"
        for name, span in (
            ("onest-latin-wght-normal.woff2", "U+0000-03FF,U+2000-22FF"),
            ("onest-cyrillic-wght-normal.woff2", "U+0400-04FF,U+2116"),
        )
    )


def figures(data: dict, labels: dict) -> dict:
    """Все числа отчёта. Отдельно от вёрстки, чтобы их можно было проверить тестом."""
    items = data["items"]
    studies = [r for r in items if r["k"] != "labo"]
    theses = [r for r in studies if r["k"] == "these"]
    by_theme = {h: Counter(r["k"] for r in studies if h in r["h"]) for h in labels}
    pairs = Counter(p for r in studies for p in combinations(sorted(r["h"]), 2))
    year = int(data["updated"][:4])
    early = [r for r in theses if year - 5 <= int(r.get("d", "0")[:4] or 0) <= year - 3]
    late = [r for r in theses if year - 2 <= int(r.get("d", "0")[:4] or 0) <= year]
    trend = []
    if len(early) >= 100 and len(late) >= 100:
        for h in labels:
            a = sum(h in r["h"] for r in early) / len(early)
            b = sum(h in r["h"] for r in late) / len(late)
            trend.append((h, a, b))
        trend.sort(key=lambda t: t[1] - t[2])
    return {
        "kinds": Counter(r["k"] for r in items),
        "total": len(studies),
        "themes": sorted(by_theme.items(), key=lambda t: -sum(t[1].values())),
        "pairs": pairs.most_common(10),
        "trend": trend,
        "spans": (f"{year - 5}-{year - 3}", f"{year - 2}-{year}"),
        "sources": Counter(r["s"] for r in studies),
        "theses": theses,
        "studies": studies,
        "labs": sorted((r for r in items if r["k"] == "labo"), key=lambda r: -r["c"]),
        "soon": sorted(
            (r for r in studies if r["s"] == "cnis" and r["d"][:4] == str(year + 1)), key=lambda r: r["t"]
        ),
        "year": year,
    }


def render(lang: str, data: dict, labels: dict, fonts: Path, logo: str) -> str:
    t, f = TEXT[lang], figures(data, labels)
    date = long_date(data["updated"], lang)
    pages, count = [], 0

    def page(body: str, cls: str = "") -> None:
        nonlocal count
        count += 1
        foot = f'<div class="foot"><span>{esc(t["foot"].format(date=date))}</span><span>{count}</span></div>'
        pages.append(f'<div class="page {cls}">{body}{foot}</div>')

    def section(key: str, body: str, **fill) -> str:
        head = f"<h2>{esc(t[key].format(**fill))}</h2>"
        lead = f'<p class="sub">{esc(t[key + "_l"].format(**fill))}</p>' if key + "_l" in t else ""
        return f"<section>{head}{lead}{body}</section>"

    # --- 1. Обложка: главные числа и выводы
    keys = []

    def point(name: str, **fill) -> None:
        if name in t:
            keys.append(f"<div><dt>{esc(t[name])}</dt><dd>{esc(t[name + '_v'].format(**fill))}</dd></div>")

    first, parts = f["themes"][0]
    point("k_theme", a=labels[first], p=percent(sum(parts.values()), f["total"], lang))
    if f["trend"]:
        h, a, b = f["trend"][0]
        y1, y2 = f["spans"]
        point("k_up", a=labels[h], x=percent(a, 1, lang), z=percent(b, 1, lang), y1=y1, y2=y2)
    (one, two), n = f["pairs"][0]
    point("k_pair", a=labels[one], b=labels[two], n=number(n, lang))
    base = f["theses"] if lang == "fr" else f["studies"]
    places = Counter(PLACE.get(r["p"], r["p"]) for r in base if r.get("p"))
    orgs = Counter(r["o"] for r in (base if lang != "ru" else f["studies"]) if r.get("o"))
    if lang == "ru":
        orgs = Counter(r["o"] for r in f["studies"] if r.get("o") and r["k"] == "projet")
    place, n = places.most_common(1)[0]
    point("k_place", a=place, p=percent(n, sum(places.values()), lang))
    org, n = orgs.most_common(1)[0]
    point("k_org", a=org, n=number(n, lang))
    if f["labs"]:
        point("k_lab", a=f["labs"][0]["t"], n=number(f["labs"][0]["c"], lang))
    big = "".join(
        f"<div><b>{number(f['kinds'][k], lang)}</b><span>{esc(label)}</span></div>"
        for k, label in t["kinds"].items()
    )
    page(
        f'<div class="top">{logo}<h1>{esc(t["title"])}</h1><p>{esc(t["place"])}. {esc(t["lead"])}</p>'
        f'<p class="when">{esc(t["state"].format(date=date))} · {t["url"]}</p></div>'
        f'<div class="big">{big}</div>'
        f'<div class="keys"><h2>{esc(t["keys"])}</h2><dl>{"".join(keys)}</dl></div>',
        "cover",
    )

    # --- 2. Темы и пары тем
    top = max(sum(p.values()) for _, p in f["themes"])
    legend = "".join(
        f'<span><i style="background:{COLORS[k]}"></i>{esc(v)}</span>' for k, v in t["legend"].items()
    )
    bars = "".join(
        bar(
            labels[h],
            [(p[k], COLORS[k]) for k in t["legend"]],
            top,
            f"{number(sum(p.values()), lang)} <small>{percent(sum(p.values()), f['total'], lang)}</small>",
        )
        for h, p in f["themes"]
        if sum(p.values())
    )
    themes = section("themes", f'<div class="legend">{legend}</div><div class="bars">{bars}</div>')
    pairs = [(f"{labels[a]} + {labels[b]}", n) for (a, b), n in f["pairs"][:7]]
    listed = "".join(f"<div>{esc(a)}<span>{number(n, lang)}</span></div>" for a, n in pairs)
    page(themes + section("pairs", f'<div class="list">{listed}</div>'))

    # --- 3. Что меняется, годы
    y1, y2 = f["spans"]
    parts3 = ""
    if f["trend"]:
        high = max(max(a, b) for _, a, b in f["trend"]) * 1.05
        rows = ""
        for h, a, b in f["trend"]:
            x1, x2 = 100 * a / high, 100 * b / high
            color = "#e0653f" if b > a else "#2546a8"
            rows += (
                f'<div class="bar"><span>{esc(labels[h])}</span><svg>'
                f'<line x1="0" x2="100%" y1="50%" y2="50%" stroke="#e7e4de"/>'
                f'<line x1="{x1:.1f}%" x2="{x2:.1f}%" y1="50%" y2="50%" stroke="{color}" stroke-width="2.4"/>'
                f'<circle cx="{x1:.1f}%" cy="50%" r="3.6" fill="#fafaf8" stroke="{color}" stroke-width="1.6"/>'
                f'<circle cx="{x2:.1f}%" cy="50%" r="4.4" fill="{color}"/></svg>'
                f"<b>{percent(a, 1, lang)} → {percent(b, 1, lang)}</b></div>"
            )
        parts3 += section("trend", f'<div class="bars trend">{rows}</div>', y1=y1, y2=y2)
    dated = Counter(r["d"][:4] for r in base if r.get("d") and (lang != "ru" or r["k"] == "projet"))
    years = [(str(y), dated.get(str(y), 0)) for y in range(f["year"] - 5, f["year"] + 1)]
    years = [(y, n) for y, n in years if n]
    high = max(n for _, n in years)
    cols = "".join(
        f'<div><b>{number(n, lang)}</b><i style="height:{32 * n / high:.1f}mm"></i>{y}</div>'
        for y, n in years
    )
    parts3 += section("years", f'<div class="cols">{cols}</div>')

    # --- 4. Где
    if lang == "fr":
        page(parts3)
        where = (
            '<div class="two">'
            + section("places", simple_bars(places.most_common(14), lang))
            + section("orgs", simple_bars(orgs.most_common(14), lang))
            + "</div>"
        )
        labs = [(r["t"], r["c"]) for r in f["labs"][:12]]
        listed = "".join(f"<div>{esc(a)}<span>{number(n, lang)}</span></div>" for a, n in labs)
        page(where + section("labs", f'<div class="list">{listed}</div>'))
    else:
        where = section("places", simple_bars(places.most_common(), lang)) if "places" in t else ""
        shown = [(a, n) for a, n in orgs.most_common(12) if n > 1]
        page(parts3 + where + section("orgs", simple_bars(shown, lang)))

    # --- 5. Опросы, источники, как читать
    last = ""
    if f["soon"] and "surveys" in t:
        listed = "".join(f"<div>{esc(r['t'])}<span>{esc(r['o'])}</span></div>" for r in f["soon"][:14])
        last += section("surveys", f'<div class="list">{listed}</div>', y=f["year"] + 1)
    elif "polls" in t:
        polls = sorted((r for r in f["studies"] if r["k"] in ("enquete", "centre")), key=lambda r: r["t"])
        listed = "".join(f"<div>{esc(r['t'])}<span>{esc(r['o'])}</span></div>" for r in polls[:13])
        if len(polls) > 13:
            listed += f"<div>+ {len(polls) - 13}<span>{t['url']}</span></div>"
        last += section("polls", f'<div class="list">{listed}</div>')
    listed = "".join(
        f"<div>{esc(t['src'][s])}<span>{number(n, lang)} {esc(t['entries'])}</span></div>"
        for s, n in f["sources"].most_common()
    )
    last += section("sources", f'<div class="list">{listed}</div>')
    last += section("method", "<ul>" + "".join(f"<li>{esc(x)}</li>" for x in t["method_t"]) + "</ul>")
    page(last)

    return (
        f'<!DOCTYPE html><html lang="{lang}"><meta charset="utf-8"><title>{esc(t["title"])} · Corpus</title>'
        f"<style>{faces(fonts)}{CSS}</style><body>{''.join(pages)}</body></html>"
    )


# --- Картинка для соцсетей -----------------------------------------------------------------------

COVER = {
    "fr": {
        "eyebrow": "Enquêtes en cours · France",
        "title": "Ce que la sociologie étudie en ce moment",
        "kinds": {
            "these": "thèses",
            "projet": "projets financés",
            "enquete": "enquêtes statistiques",
            "labo": "laboratoires",
        },
    },
    "en": {
        "eyebrow": "Studies under way · US, Canada, UK, Australia",
        "title": "What sociology is studying right now",
        "kinds": {"projet": "funded projects", "these": "doctoral projects", "enquete": "national surveys"},
    },
    "ru": {
        "eyebrow": "Идущие исследования · ЕАЭС",
        "title": "Что сейчас изучают социологи",
        "kinds": {"projet": "проекты с грантами", "enquete": "регулярные опросы", "centre": "центры"},
    },
}
# Имя файла → ширина и высота. Первая показывается, когда страницу отправляют ссылкой, вторую удобно
# приложить к записи самой: вертикальная картинка в ленте крупнее.
COVER_SIZES = {"apercu": (1200, 630), "affiche": (1080, 1350)}
COVER_CSS = """
* { box-sizing: border-box; margin: 0; padding: 0 }
body { font-family: Onest, sans-serif; color: #1a1917; background: #fafaf8; -webkit-font-smoothing: antialiased }
main { position: absolute; left: 0; top: 0; overflow: hidden; display: flex }
.say { display: flex; flex-direction: column }
.logo svg { display: block; height: 100%; width: auto }
.eyebrow { color: #2546a8; font-weight: 600 }
h1 { font-weight: 680; letter-spacing: -.03em; line-height: 1.04; text-wrap: balance }
dl { display: flex; flex-wrap: wrap }
dt { font-weight: 680; letter-spacing: -.02em; line-height: 1 }
dd { color: #5c5852; line-height: 1.2 }
dd i { display: inline-block; width: .6em; height: .6em; border-radius: 50%; margin-right: .4em }
.url { font-weight: 600 }
.rows { flex: 1; display: flex; flex-direction: column; justify-content: space-between; min-width: 0 }
.rows p { font-weight: 600; line-height: 1.15 }
.rows p b { font-weight: 500; color: #5c5852 }
.rows svg { display: block }
.apercu { width: 1200px; height: 630px }
.apercu .say { width: 590px; padding: 52px 0 46px 60px }
.apercu .logo { height: 54px }
.apercu .eyebrow { font-size: 23px; margin-top: 34px }
.apercu h1 { font-size: 62px; margin-top: 12px }
.apercu dl { gap: 18px 38px; margin-top: auto }
.apercu dt { font-size: 46px }
.apercu dd { font-size: 21px; margin-top: 4px }
.apercu .url { display: none }
.apercu .rows { background: #fff; border-left: 1px solid #e7e4de; margin-left: 40px; padding: 50px 44px 46px 40px }
.apercu .rows p { font-size: 21px; margin-bottom: 9px }
.affiche { width: 1080px; height: 1350px; flex-direction: column }
.affiche .say { padding: 64px 72px 0 }
.affiche .logo { height: 66px }
.affiche .eyebrow { font-size: 31px; margin-top: 38px }
.affiche h1 { font-size: 84px; margin-top: 14px }
.affiche dl { gap: 40px; margin-top: 40px; flex-wrap: nowrap; white-space: nowrap }
.affiche dt { font-size: 62px }
.affiche dd { font-size: 25px; margin-top: 6px }
.affiche .url { order: 9; position: absolute; left: 72px; bottom: 48px; font-size: 31px; color: #2546a8 }
.affiche .rows { padding: 52px 72px 122px }
.affiche .rows p { font-size: 28px; margin-bottom: 12px }
"""


def dots(parts: Counter, width: int, step: float) -> str:
    """Поле точек одной темы: столбцами, как на странице. Одна точка: одно исследование."""
    kinds = [k for k in COLORS for _ in range(parts[k])]
    per_row = int(width // step)
    circles = "".join(
        f'<circle cx="{(i % per_row + 0.5) * step:.1f}" cy="{(i // per_row + 0.5) * step:.1f}" '
        f'r="{step * 0.36:.2f}" fill="{COLORS[k]}"/>'
        for i, k in enumerate(kinds)
    )
    height = -(-len(kinds) // per_row) * step
    return f'<svg width="{width}" height="{height:.0f}" viewBox="0 0 {width} {height:.0f}">{circles}</svg>'


def cover(lang: str, data: dict, labels: dict, fonts: Path, logo: str, name: str) -> str:
    t, f = COVER[lang], figures(data, labels)
    big = "".join(
        f"<div><dt>{number(f['kinds'][k], lang)}</dt><dd>"
        + (f'<i style="background:{COLORS[k]}"></i>' if k in COLORS else "")
        + f"{esc(label)}</dd></div>"
        for k, label in t["kinds"].items()
    )
    small = f["total"] < 200  # в российской базе точек мало, рисуем крупнее
    width, step = (486, 18 if small else 9) if name == "apercu" else (936, 26 if small else 13.4)
    fields = "".join(
        f"<div><p>{esc(labels[h])} <b>{number(sum(p.values()), lang)}</b></p>{dots(p, width, step)}</div>"
        for h, p in f["themes"][:5]
    )
    return (
        f'<!DOCTYPE html><html lang="{lang}"><meta charset="utf-8"><style>{faces(fonts)}{COVER_CSS}</style>'
        f'<body><main class="{name}"><div class="say"><div class="logo">{logo}</div>'
        f'<p class="eyebrow">{esc(t["eyebrow"])}</p><h1>{esc(t["title"])}</h1><dl>{big}</dl>'
        f'<p class="url">{TEXT[lang]["url"]}</p></div><div class="rows">{fields}</div></main></body></html>'
    )


def chrome() -> str:
    for name in ("google-chrome", "google-chrome-stable", "chromium", "chromium-browser"):
        if path := shutil.which(name):
            return path
    raise SystemExit("Нужен Google Chrome или Chromium")


def browser(page: Path, *options: str) -> None:
    root = ["--no-sandbox"] if os.geteuid() == 0 else []
    command = [chrome(), "--headless=new", *root, "--disable-gpu", "--virtual-time-budget=5000", *options]
    subprocess.run([*command, page.as_uri()], check=True, capture_output=True, timeout=120)


def drawing(path: Path | None) -> str:
    text = path.read_text("utf-8") if path and path.is_file() else ""
    return text[text.find("<svg") :] if "<svg" in text else ""


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--data", required=True, type=Path)
    parser.add_argument("--fonts", required=True, type=Path)
    parser.add_argument("--logo", type=Path, help="wordmark-paper.svg: белый логотип для обложки")
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--html", action="store_true", help="сохранить и HTML, для проверки вёрстки")
    args = parser.parse_args()
    with open(HERE / "themes.toml", "rb") as f:
        labels = tomllib.load(f)["labels"]
    logo = drawing(args.logo)
    color_logo = drawing(args.logo.with_name("wordmark.svg") if args.logo else None)  # цветной, рядом с белым
    args.out.mkdir(parents=True, exist_ok=True)
    for lang in TEXT:
        data = json.loads((args.data / f"{lang}.json").read_text("utf-8"))
        with tempfile.TemporaryDirectory() as tmp:
            page = Path(tmp) / "report.html"
            page.write_text(render(lang, data, labels[lang], args.fonts, logo), "utf-8")
            target = args.out / f"corpus-enquetes-{lang}.pdf"
            browser(page, "--no-pdf-header-footer", f"--print-to-pdf={target.resolve()}")
            for name, (w, h) in COVER_SIZES.items() if color_logo else ():
                sheet = Path(tmp) / "cover.html"
                sheet.write_text(cover(lang, data, labels[lang], args.fonts, color_logo, name), "utf-8")
                picture = args.out / f"{name}-{lang}.png"
                browser(
                    sheet, "--hide-scrollbars", f"--window-size={w},{h}", f"--screenshot={picture.resolve()}"
                )
            if args.html:
                shutil.copy(page, args.out / f"{lang}.html")
        print(f"{target.name}: {target.stat().st_size // 1024} КБ")
    return 0


if __name__ == "__main__":
    sys.exit(main())
