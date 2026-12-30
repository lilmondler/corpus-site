#!/usr/bin/env python3
"""База «Enquêtes en cours» для сайта: обходит открытые источники и обновляет три файла данных.

    python site/registry/registry.py --data site/static/enquetes/data            # всё
    python site/registry/registry.py --data … --only theses,cnis                 # часть источников
    python site/registry/registry.py --data … --raw папка                        # из сохранённых ответов

Правила те же, что у Клиномира (просьба владелицы 30.12.2026):
  - расписания у источников нет, поэтому робот проверяет их каждый день и берёт, что изменилось;
  - у каждого источника своя дата обновления, она видна на странице;
  - повторы сводятся в одну запись; у новой записи есть дата появления в базе;
  - закончившееся (дата окончания прошла) с витрины уходит само;
  - источник не ответил или отдал подозрительно мало: остаются прежние записи и прежняя дата.

Имён людей в базе нет: ни аспирантов, ни руководителей. Только тема, организация, даты и ссылка
на официальную карточку. Темы расставляются по словам из themes.toml, без ИИ.
Только стандартная библиотека: робот работает в открытом репозитории corpus-site без установки пакетов.
"""

from __future__ import annotations

import argparse
import datetime as dt
import html
import json
import re
import sys
import time
import tomllib
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter
from http.cookiejar import CookieJar
from pathlib import Path

HERE = Path(__file__).resolve().parent
AGENT = "CorpusRegistry/1.0 (+https://moncorpus.fr/enquetes/; contact@moncorpus.fr)"
KEEP_SHARE = 0.6  # меньше 60 % от прошлого раза: похоже на сбой источника, а не на новость
MISSES = 3  # столько проверок подряд запись может пропадать из ответа источника, потом уходит
LOW_LIMIT = 5  # столько проверок подряд источник отдаёт мало: значит, это не сбой, а новость
NEW_DAYS = 21  # сколько дней запись считается новой
FR_SINCE = 2021  # диссертации, начатые раньше, часто остаются в реестре незакрытыми


# --- Сеть ------------------------------------------------------------------------------------


class Net:
    """Вежливый клиент: называет себя, ждёт между запросами, повторяет один раз."""

    def __init__(self, delay: float = 0.6):
        self.delay = delay
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(CookieJar()))

    def get(self, url: str, data: dict | None = None, headers: dict | None = None) -> str:
        if not url.startswith("https://"):
            raise ValueError(f"только https: {url}")
        body = urllib.parse.urlencode(data).encode() if data is not None else None
        request = urllib.request.Request(url, data=body, headers={"User-Agent": AGENT, **(headers or {})})
        for attempt in (1, 2):
            time.sleep(self.delay)
            try:
                with self.opener.open(request, timeout=60) as response:
                    return response.read().decode("utf-8", "replace")
            except (urllib.error.URLError, TimeoutError):
                if attempt == 2:
                    raise
                time.sleep(5)
        raise RuntimeError("недостижимо")

    def json(self, url: str, **params):
        return json.loads(self.get(url + ("?" + urllib.parse.urlencode(params) if params else "")))


# --- Мелочи ----------------------------------------------------------------------------------


# Слово и прилипшее к нему следующее: «des|Personnes», «écoles|Schèmes». Акронимы вроде «foRêt» не трогаем.
GLUED = re.compile(r"(?<![^\W\d_])([a-zà-ÿœ]{2,})(?=[A-ZÀ-Ý][a-zà-ÿœ]{4,})")
SMALL_WORDS = {"des", "les", "aux", "sur", "pour", "dans", "chez", "une", "the", "and", "for", "with"}


def spaced(text: str) -> str:
    """Пропавшие пробелы: «frontière,du genre», «intérieur »La», «migration.Une», «desPersonnes».

    «professeur des écolesSchèmes, appropriations»: в реестре между названием и подзаголовком был перенос
    строки, ставим двоеточие. Несколько таких мест сразу бывают только у акронимов, их не трогаем.
    """
    text = re.sub(r"(?<=[a-zà-ÿ]),(?=[a-zà-ÿ])", ", ", text)
    text = re.sub(r"(?<=[»?])(?=[A-ZÀ-Ý])", " ", text)
    text = re.sub(r"(?<=\s):(?=\w)", ": ", text)
    text = re.sub(r"(?<=[a-zà-ÿ]{4}),(?=[A-ZÀ-Ý][a-zà-ÿ])", ", ", text)
    text = re.sub(
        r"(?<=[a-zà-ÿ]{4})(?=(?:Une?|Des|Les?|La|Du)\s[a-zà-ÿ])", " : ", text
    )  # «visibilitéUne sociologie»
    text = re.sub(r"(?<=[a-zà-ÿ]{3})\.(?=[A-ZÀ-Ý][a-zà-ÿ])", ". ", text)
    if len(re.findall(r"[a-zà-ÿœ][A-ZÀ-Ý]", text)) == 1 and (m := GLUED.search(text)):
        word = m.group(1)
        if word in SMALL_WORDS:
            text = text[: m.end()] + " " + text[m.end() :]
        elif len(word) >= 4 and not word.endswith("o"):  # «agroEcologie», «neuroMarketing»: одно слово
            text = text[: m.end()] + " : " + text[m.end() :]
    return text


def fixes(table: str) -> dict[str, str]:
    """Таблица из curated.toml: слипшиеся слова [words], названия опросов [surveys], сроки [anr_end]."""
    with open(HERE / "curated.toml", "rb") as f:
        return tomllib.load(f).get(table, {})


FIXES = fixes("words")
SURVEYS = fixes("surveys")


def repair(text: str) -> str:
    """Следы чужих перекодировок: «IntÃ©rÃªts», «l?apprentissage», «₀ mot ε» вместо кавычек."""
    if re.search(r"Ã[\x80-\xbf]", text):
        text = re.sub(
            r"(?:[\xc3\xc2][\x80-\xbf])+",
            lambda m: m.group().encode("latin-1").decode("utf-8", "ignore"),
            text,
        )
    text = re.sub(r"(?<=\b[ldnscjmLDNSCJM])[?‘](?=\w)", "’", text)
    text = unicodedata.normalize("NFC", text.replace("\u036d", "ë"))  # буква и знак над ней порознь
    text = re.sub("[\u200b-\u200f\u2060\ufeff\u00ad]", "", text).replace("\u02f8", ":")
    text = re.sub("(?<=\\w)[\u2219\u2022\u2027\u22c5](?=\\w)", "·", text)  # «étudiant∙es», «ancien•ne•s»
    text = re.sub(r"\be- (?=[a-zé])", "e-", text)
    text = re.sub(r"(?<=[eau])`(?=\w)", "\u0300", re.sub(r"(?<=e)´(?=\w)", "\u0301", text))  # «mode`les»
    text = unicodedata.normalize("NFC", re.sub(r"´E(?=\w)", "É", text))
    # Греческие буквы на месте французских: «φléments», «Φtude», «Moyen νge», «Χtre», «GRATUITφ».
    text = re.sub(r"(?<=[A-Z])φ|(?<=-)φ(?=[A-Z])|\bΦ(?=[a-zé])", "É", text)
    text = re.sub(r"(?<=[.?!] )φ|φ(?=gypte|tats-Unis|tat\b)", "É", text)
    text = re.sub(r"φ(?=[a-zé])", "é", text)
    text = re.sub(r"\bνge\b", "Âge", re.sub(r"\b[\u03a7\u03c7]tre\b", "Être", text))
    text = re.sub(r"(?<=[a-zé])δ(?=[a-zé])", "·", text)  # «enseignantδeδs»
    return re.sub(r"\s*ε(?!\w)", " »", re.sub(r"₀\s*", "« ", text)) if "₀" in text and "ε" in text else text


# «Titre : …», «… (titre provisoire)», «… (Resubmission)»: пометки для себя, а не часть названия.
DRAFT = re.compile(r"^titre\s*:\s*|\s*\((?:titre )?(?:provisoire|de travail)\)$|\s*\(resubmission\)$", re.I)


ACRONYMS = re.compile(r"\b(?:ia|onu|oms|ue|cnrs|vih|lgbt|lgbtq|rdc|pma|gpa|ong|rsa|ehpad|staps)\b")


def clean(text: str | None) -> str:
    """Одна строка без разметки и управляющих знаков (в theses.fr встречается \\x97)."""
    text = repair(html.unescape(re.sub(r"<[^>]+>", " ", text or "")))
    text = text.replace("\x97", ":").replace("\x96", "-").replace("\x92", "’").replace("\x9c", "œ")
    text = re.sub(r"[\x00-\x1f\x7f-\x9f]", " ", text)
    text = spaced(re.sub(r"\s+", " ", text).strip().strip('"').strip())
    text = re.sub(r"\s*:\s*:\s*", ": ", text)
    text = re.sub(r"''+", "'", text)
    text = re.sub(r"(?<=[\w)»])\s*\.$", "", text)  # точка в конце названия
    text = DRAFT.sub("", text)
    if len(text) < 700:  # подзаголовок вписан несколько раз; на целой странице такой поиск слишком долгий
        text = re.sub(r"(.{15,}?)(?:\s*:\s*\1)+$", r"\1", text)
    if len(text) > 12 and text.isupper():  # КРИЧАЩИЕ заголовки
        text = re.sub(r"(?<=[.?!] )\w", lambda m: m.group().upper(), text[0] + text[1:].lower())
        text = ACRONYMS.sub(lambda m: m.group().upper(), text)
    for wrong, right in FIXES.items():
        text = re.sub(rf"(?<!\w){re.escape(wrong)}(?!\w)", right, text)
    return text[:1].upper() + text[1:]


def fold(text: str) -> str:
    """Для сравнения: без регистра, диакритики и знаков."""
    text = unicodedata.normalize("NFKD", text.lower())
    text = "".join(c for c in text if not unicodedata.combining(c))
    return re.sub(r"[^a-zа-я0-9]+", " ", text).strip()


def iso(value: str | None, order: str = "dmy") -> str:
    """Дата источника → ГГГГ-ММ-ДД. order: dmy (Франция) или mdy (США)."""
    value = (value or "").strip()
    if m := re.match(r"(\d{4})-(\d\d)-(\d\d)", value):
        return "-".join(m.groups())
    if m := re.match(r"(\d\d)/(\d\d)/(\d{4})$", value):
        a, b, year = m.groups()
        day, month = (a, b) if order == "dmy" else (b, a)
        return f"{year}-{month}-{day}"
    return ""


MONTH_NUMBER = {
    m: i
    for i, m in enumerate(
        "January February March April May June July August September October November December".split(), 1
    )
}


def month_range(text: str) -> tuple[str, str]:
    """«October 2026 to May 2030» → ("2026-10-01", "2030-05-28")."""
    found = re.findall(r"([A-Z][a-z]+) (\d{4})", text)
    days = [f"{y}-{MONTH_NUMBER[m]:02d}" for m, y in found if m in MONTH_NUMBER]
    return (days[0] + "-01" if days else "", days[1] + "-28" if len(days) > 1 else "")


def item(source: str, ident: str, kind: str, title: str, **more) -> dict:
    record = {"s": source, "i": ident, "k": kind, "t": clean(title)}
    record.update({k: v for k, v in more.items() if v})
    return record


# --- Франция ---------------------------------------------------------------------------------


def load_places() -> dict:
    with open(HERE / "places.toml", "rb") as f:
        return tomllib.load(f)


PLACES = load_places()
CITIES = {city for _, city in PLACES["universities"].values()}


def university(name: str) -> tuple[str, str]:
    """Название вуза в theses.fr → (привычное название, город)."""
    key = re.sub(r"\s*\((?:EPE ; )?\d{4}-.*?\)", "", name or "").strip()
    label, city = PLACES["universities"].get(key, [key, ""])
    return label, city


THESES = "https://theses.fr/api/v1/theses/recherche/"
# Социология и демография: одна секция (19) Национального совета университетов.
THESES_WORDS = ("sociologie OR sociologique", "démographie OR démographique OR population")


def fetch_theses(net: Net) -> list[dict]:
    rows = {r["id"]: r for words in THESES_WORDS for r in theses_page(net, words)}
    return parse_theses(list(rows.values()))


def theses_page(net: Net, words: str) -> list[dict]:
    rows, total, start = [], 1, 0
    while start < total:
        page = net.json(
            THESES,
            q=f"({words}) AND status:enCours",
            debut=start,
            nombre=500,
            tri="dateDesc",
        )
        total = page["totalHits"]
        if not page["theses"]:
            break
        rows += page["theses"]
        start += 500
    return rows


# Дисциплины, где «социология» только в ключевых словах обычно о социологии литературы или перевода.
FAR_FIELDS = re.compile(
    r"litt[ée]r|langu|langage|philosoph|histoire|musi|\barts?\b|anglophone|th[ée]olog|m[ée]cani|g[ée]nie|informati(?!on)|"
    r"g[ée]oscience|biom[ée]d|math[ée]m|physique|chimie",
    re.I,
)


def is_sociology(thesis: dict) -> bool:
    """Социология в дисциплине или в названии; в ключевых словах, если дисциплина не далёкая. И демография."""
    field = thesis.get("discipline") or ""
    if re.search(r"d[ée]mograph", field, re.I):
        return True
    if re.search(r"sociolog", thesis.get("titrePrincipal") or "", re.I):
        return True
    words = " ".join(s.get("libelle") or "" for s in thesis.get("sujets") or [])
    if re.search(r"sociolog", field, re.I):
        # «Философия, история и социология наук»: там и Евклид, и Лейбниц. Нужно подтверждение в словах.
        return not FAR_FIELDS.search(field) or bool(re.search(r"soci", words, re.I))
    return bool(re.search(r"sociolog", words, re.I)) and not FAR_FIELDS.search(field)


def parse_theses(rows: list[dict]) -> list[dict]:
    out, skip = [], excluded("theses")
    for r in rows:
        if r["id"] in skip:
            continue
        start = iso(r.get("datePremiereInscriptionDoctorat"))
        if not start or int(start[:4]) < FR_SINCE or not r.get("titrePrincipal") or not is_sociology(r):
            continue
        labs = [p["nom"] for p in r.get("partenairesDeRecherche") or [] if p.get("type") == "Laboratoire"]
        words = [s["libelle"] for s in r.get("sujets") or [] if s.get("langue") == "fr"]
        label, city = university(r.get("etabSoutenanceN", ""))
        city = PLACES["lab_city"].get(lab_name(labs[0]), city) if labs else city
        out.append(
            item(
                "theses",
                r["id"],
                "these",
                r["titrePrincipal"],
                o=label,
                p=city,
                d=start,
                l=lab_name(labs[0]) if labs else "",
                raw=labs[0] if labs else "",
                w=" | ".join(dict.fromkeys(words)),
            )
        )
    unique = {}
    for r in out:  # одна работа под двумя номерами; до подсчёта лабораторий, чтобы числа сходились
        unique.setdefault(title_key(r["t"]) or r["i"], r)
    return list(unique.values())


def title_key(title: str) -> str:
    """Для сведения повторов. Короткие названия бывают у разных работ: для них ключа нет.

    «R2D2-MH_Risk…», «Risk… (R2D2-MH)»: один проект, у каждого партнёра своя запись.
    """
    title = re.sub(r"^[\w-]{3,20}(?:_(?=[A-Z])|\s*:\s| - )|\s*\([\w-]{3,20}\)$", "", title)
    key = fold(title).replace(" ", "")
    return key if len(key) > 30 else ""


def lab_name(name: str) -> str:
    name = clean(name)
    name = re.sub(r"^(?:(?:UMR|UR|UM|ULR|EA|UPR)[_ ]?(?:D\s)?\d+[\s:-]*)+", "", name) or name  # номера в CNRS
    name = re.sub(r"\s*\([^()]*;[^()]*\)", "", name)  # «(Nanterre ; 2004-...)»: пометка каталога
    # «LISE - Laboratoire…» → «Laboratoire… (LISE)»
    if m := re.match(r"([A-Z][\w&]{2,14}(?:-[A-Z]+)?)(?:\s*[_:]\s*|\s+-\s*|\s*-\s+)([A-ZÉ].{11,})$", name):
        name = f"{m.group(2).strip()} ({m.group(1)})"
    # «(Paris)», «(Noisy-le-Grand)», «(France, 1998)»: тоже пометки. Сокращение в скобках остаётся.
    while (m := re.search(r"\s*\(([^()]*)\)$", name)) and not re.fullmatch(r"[A-Z][A-Z\d]{2,}\s?\d?", m[1]):
        if not (re.search(r"[ \d]|-l[ae]s?-|-sur-", m[1]) or m[1] in CITIES):
            break
        name = name[: m.start()]
    name = (
        PLACES["labs"].get(fold(name)) or PLACES["labs"].get(fold(re.sub(r"\([^()]*\)$", "", name))) or name
    )
    return name[:1].upper() + name[1:]


ESR = "https://data.enseignementsup-recherche.gouv.fr/api/explore/v2.1/catalog/datasets/"


def esr_records(net: Net, dataset: str, where: str, select: str = "") -> list[dict]:
    rows, total = [], 1
    while len(rows) < total and len(rows) < 5000:
        params = {"limit": 100, "offset": len(rows), "where": where}
        if select:
            params["select"] = select
        page = net.json(f"{ESR}{dataset}/records", **params)
        total = page["total_count"]
        if not page["results"]:
            break
        rows += page["results"]
    return rows


def fetch_anr(net: Net) -> list[dict]:
    """Проекты ANR двух комитетов о современном обществе (CE41, CE55) и все с «социологией» в описании."""
    # С 2022 года и без сдвига: законченные уходят сами по сроку, а проекты на 60 месяцев ещё идут.
    years = ",".join(f'"{y}"' for y in range(2022, dt.date.today().year + 1))
    dataset = "export-des-financements-exposes-dans-scanr"
    rows = esr_records(
        net, dataset, f'type="ANR" and year in ({years}) and (id like "CE41" or id like "CE55")'
    )
    rows += esr_records(
        net,
        dataset,
        f'type="ANR" and year in ({years}) and (search("sociologie") or '
        f'search("sociologique") or search("sociology"))',
    )
    return parse_anr(rows)


def _loads(value):
    if isinstance(value, str):
        try:
            return json.loads(value)
        except ValueError:
            return {}
    return value or {}


ORG_WORD = re.compile(
    r"\d|(?i:\b(?:univ|centre\b|center\b|labo(?:ratoire)?s?\b|instit|[ée]coles?\b|cnrs|inserm|inra|unit[ée]s?\b|umr|"
    r"maison d|fondation|[ée]quipe|soci[ée]t[ée]|recherches?\b|[ée]tudes|sciences|observatoire|groupe?s?\b))"
    r"|^[A-Z][A-Z0-9-]{2,}$"
)


def organisation_only(name: str) -> str:
    """В реестре вместо организации иногда стоит имя человека: такое не берём."""
    name = re.sub(r"\s+", " ", (name or "").split("__")[0]).strip()
    return clean(name) if ORG_WORD.search(name) or fold(name) in PLACES["organisations"] else ""


INSTITUTION = re.compile(
    r"universi|college|school|institut|academy|council|centre|center|museum|trust|society|polytech|laborator|"
    r"foundation|association|hospital|c[ée]gep|[ée]cole|office|ministr|service|agency|limited|h[ôo]pita|\bchu\b|conseil|\bhec\b|monnet|\bltd\b|\binc\b",
    re.I,
)


def institution_only(name: str) -> str:
    """Последний заслон от имён людей в реестрах, где рядом с организацией стоит руководитель.

    «Birkbeck CollegeSupervisor:Ann Example» → «Birkbeck College»; «Ann Example», «Responsable : …» → пусто.
    """
    name = re.sub(r"\s+", " ", name or "").strip()
    if ":" in name:
        name = re.sub(r"\s*(?:\w+ )?[A-Z]?[a-zéè]+$", "", name.split(":")[0].rstrip()).strip()
    one_word = bool(name) and " " not in name  # «Askoria», «Handéo»: имя человека одним словом не пишут
    return name if one_word or ORG_WORD.search(name) or INSTITUTION.search(name) else ""


def parse_anr(rows: list[dict]) -> list[dict]:
    out = {}
    for r in rows:
        label, words = _loads(r.get("label")), _loads(r.get("keywords"))
        title = label.get("fr") or label.get("default") or label.get("en")
        text = json.dumps([label, words], ensure_ascii=False)
        if not title or not (re.search(r"-CE(41|55)-", r["id"]) or re.search(r"sociolog", text, re.I)):
            continue
        people = _loads(r.get("participants")) or []
        # Сначала координатор; если у него записан человек, то следующий участник-организация.
        people = sorted(people, key=lambda p: "coord" not in (p.get("role") or "").lower())
        names = [organisation_only((p.get("label") or {}).get("default", "")) for p in people]
        flat = [w for group in words.values() if isinstance(group, list) for w in group]
        out[r["id"]] = item(
            "anr",
            r["id"],
            "projet",
            title,
            d=f"{r['year']}",
            o=next((name for name in names if name), ""),
            a=clean(_loads(r.get("acronym")).get("default", "")),
            w=" | ".join(flat[:12]),
        )
    return list(out.values())


MOIS = "janvier février mars avril mai juin juillet août septembre octobre novembre décembre".split()


def anr_end(page: str, year: str) -> str:
    """Конец проекта с карточки ANR: «octobre 2022 - 48 Mois» → 2026-09-30.

    Начало бывает пустым. Тогда считаем от самого позднего обычного начала (апрель следующего года) и
    ставим дату, только если проект и по этому счёту уже закончился: такая запись уйдёт с витрины.
    """
    text = clean(page).lower()
    found = re.search(
        r"dur[ée]e du projet scientifique\s*:?\s*(?:([a-zéû]+)\s+(\d{4}))?\s*[-–]\s*(\d+)\s*mois", text
    )
    if not found:
        return ""
    known = found[1] in MOIS
    first = int(found[2]) * 12 + MOIS.index(found[1]) if known else (int(year) + 1) * 12 + 3
    after = first + int(found[3])  # первый месяц после конца
    end = (dt.date(after // 12, after % 12 + 1, 1) - dt.timedelta(days=1)).isoformat()
    return end if known or end < dt.date.today().isoformat() else ""


def with_anr_ends(net: Net, records: list[dict], old: dict) -> list[dict]:
    """Срок есть только на карточке проекта. Каждую читаем один раз: дата остаётся в нашей базе."""
    ends = {r["i"]: r["e"] for r in old.get("items", []) if r["s"] == "anr" and r.get("e")} | fixes("anr_end")
    failed = 0
    for r in records:
        end = ends.get(r["i"], "")
        if not end and failed < 2:  # карточки не отвечают: не стучимся дальше, срок появится в другой раз
            try:
                end = anr_end(net.get(f"https://anr.fr/Projet-{r['i']}"), r["d"])
                failed = 0
            except Exception as error:
                failed += 1
                print(f"::warning::карточка {r['i']}: {type(error).__name__}: {error}")
        if end:
            r["e"] = end
    return records


# Поиск реестра отдаёт и далёкое (аквакультура, римские города), поэтому проверяем название.
SOCIAL_HZ = re.compile(
    r"sociolog|social|inequal|discriminat|gender|women|racis|migra|visa|generation|youth|famil|welfare|civic|participat|"
    r"work|labour|behavio|legitim|religio|solidarit|poverty|educat|housing",
    re.I,
)
NOT_SOCIAL_HZ = re.compile(
    r"roman\b|modernis|centur|\b1[0-8]\d\d\b|literature|livestock|species|"
    r"smart cities|economic policies|leukaemia|forest|crop|farm",
    re.I,
)


def fetch_horizon(net: Net) -> list[dict]:
    rows = esr_records(
        net,
        "fr-esr-all-projects-signed-informations",
        'search("SH3") or search("sociology")',
        "project_id,acronym,title,start_date,end_date,panel_code,country_name_fr,framework",
    )
    found = parse_horizon(rows)
    partners = {}
    for i in range(0, len(found), 20):
        ids = ", ".join(f'"{r["i"]}"' for r in found[i : i + 20])
        for dataset in ("fr-esr-horizon-projects-entities", "fr-esr-h2020-projects-entities"):
            for row in esr_records(
                net,
                dataset,
                f'country_code="FRA" and project_id in ({ids})',
                "project_id,entities_name,role",
            ):
                partners.setdefault(row["project_id"], []).append(row)
    return with_french_partner(found, partners)


def with_french_partner(records: list[dict], partners: dict[str, list[dict]]) -> list[dict]:
    """Организация проекта: французский координатор, а если координатор не во Франции, то первый участник."""
    for r in records:
        rows = sorted(partners.get(r["i"], []), key=lambda p: p.get("role") not in ("Coordinator", "PI"))
        if rows:
            r["o"] = PLACES["horizon"].get(rows[0]["entities_name"], rows[0]["entities_name"])
    return records


def parse_horizon(rows: list[dict]) -> list[dict]:
    out = {}
    for r in rows:
        countries = r.get("country_name_fr") or []
        countries = [countries] if isinstance(countries, str) else countries
        name = f"{r['title']} {r.get('acronym') or ''}"
        # SH3: комиссия ERC «Социальный мир и его взаимодействия», её проекты берём все.
        ours = (r.get("panel_code") or "").startswith("SH3")
        if not ours and (not SOCIAL_HZ.search(name) or NOT_SOCIAL_HZ.search(name)):
            continue
        if "France" in countries and (r.get("end_date") or "") >= dt.date.today().isoformat():
            out[r["project_id"]] = item(
                "horizon",
                r["project_id"],
                "projet",
                r["title"],
                a=r.get("acronym"),
                d=iso(r["start_date"]),
                e=iso(r["end_date"]),
                o=r.get("framework"),
            )
    return list(out.values())


IRESP = "https://iresp.net/projets-finances/"


def fetch_iresp(net: Net) -> list[dict]:
    """Проекты Института исследований общественного здоровья, где среди дисциплин есть социология."""
    rows = [r for r in parse_iresp_list(net.get(IRESP)) if iresp_social(r)]
    return [r for r in (parse_iresp_card(row, net.get(row["url"])) for row in rows) if r]


def parse_iresp_list(page: str) -> list[dict]:
    rows = []
    for card in page.split('<div class="projet_finance">')[1:]:
        link = re.search(
            r'class="titre">\s*<a href="(https://iresp\.net/projets_finances/[^"]+)"[^>]*>(.*?)</a>',
            card,
            re.S,
        )
        year = re.search(r"<i>\s*(\d{4})\s*</i>", card)
        fields = re.search(r'class="disciplines">(.*?)</div>', card, re.S)
        if link and year:
            rows.append(
                {
                    "url": link.group(1),
                    "t": link.group(2),
                    "year": int(year.group(1)),
                    "fields": clean(fields.group(1)) if fields else "",
                }
            )
    return rows


def iresp_social(row: dict) -> bool:
    text = f"{row['fields']} {row['t']}"
    return row["year"] >= dt.date.today().year - 5 and bool(
        re.search(r"sociolog|sciences sociales|d[ée]mograph", text, re.I)
    )


def parse_iresp_card(row: dict, page: str) -> dict | None:
    text = clean(page[page.find("<body") :] if "<body" in page else page)
    state = re.search(r"[ÉE]tat du projet\s*(En cours|Clos|Termin[ée])", text)
    months = re.search(r"Dur[ée]e\s*(\d+)\s*mois", text)
    if not state or state.group(1) != "En cours":
        return None
    # Пометку «En cours» снимают не всегда: через год после расчётного конца проект не показываем.
    if months and row["year"] + -(-int(months.group(1)) // 12) + 1 < dt.date.today().year:
        return None
    # Имя руководителя стоит до слов «Structure administrative», поэтому берём только то, что после.
    host = re.search(
        r"Structure administrative de rattachement\s*:\s*(.{2,90}?)\s*(?:Laboratoire ou |N° RNSR|Autres)",
        text,
    )
    lab = re.search(
        r"Laboratoire ou [ée]quipe\s*:\s*(.{2,110}?)\s*(?:N° RNSR|Autres [ée]quipes|Vous [êe]tes)", text
    )
    return item(
        "iresp",
        row["url"].rstrip("/").rsplit("/", 1)[1][:90],
        "these" if re.search(r"Contrat doctoral|ann[ée]e de th[èe]se", text) else "projet",
        row["t"],
        u=row["url"],
        o=clean(institution_only(host.group(1))) if host else "",
        l=clean(institution_only(lab.group(1))) if lab else "",
        d=str(row["year"]),
    )


CNIS = "https://www.cnis.fr/enquetes/"
# Не обследования людей: бюллетени актов гражданского состояния, лесной и земельный учёт, цены участков.
CNIS_SKIP = re.compile(
    r"Bulletin d.état civil|Inventaire forestier|Teruti|EPTB|fourniture par l.Insee|^Pilote ", re.I
)


def fetch_cnis(net: Net, known: dict[str, dict] | None = None) -> list[dict]:
    rows, page = [], 1
    while page < 60:
        try:
            batch = parse_cnis_list(net.get(f"{CNIS}page/{page}/" if page > 1 else CNIS))
        except urllib.error.HTTPError as error:
            if error.code == 404 and page > 1:  # за последней страницей
                break
            raise
        if not batch:
            break
        known = {r["url"] for r in rows}  # соседние страницы иногда повторяют строку
        rows += [r for r in batch if r["url"] not in known]
        page += 1
    out = []
    for row in rows:
        if re.search(r"Entreprise|Etablissement|légale|Collectivité", row["unit"]) or CNIS_SKIP.search(
            row["name"]
        ):
            continue
        out.append(parse_cnis_card(row, net.get(row["url"])))
    return [r for r in out if r]


def parse_cnis_list(page: str) -> list[dict]:
    rows = []
    for tr in re.findall(r"<tr[^>]*data-seo-container.*?</tr>", page, re.S):
        cells = re.findall(r"<td[^>]*>(.*?)</td>", tr, re.S)
        link = re.search(r'href="(https://www\.cnis\.fr/enquetes/[^"#]+)"', tr)
        if link and len(cells) >= 7:
            rows.append(
                {
                    "url": link.group(1),
                    "name": clean(cells[2]),
                    "producer": clean(cells[3]),
                    "period": clean(cells[5]),
                    "unit": clean(cells[6]),
                    "theme": clean(cells[1]),
                }
            )
    return rows


def survey_name(name: str) -> str:
    """В таблице Cnis слово «Enquête» опущено: «Nationale en Collèges…» → «Enquête nationale en Collèges…»."""
    if re.match(r"(?:Nationale|Longitudinale|Globale|Sur|Auprès)\b", name):
        return "Enquête " + name[0].lower() + name[1:]
    return name


def producer_name(name: str) -> str:
    if m := re.search(
        r"\(((?:Insee|Ined|Céreq|OFDT|OVE|Inserm|Irdes|Drees|Depp|Dares|INJEP|SSMSI|SDES|Sies|DSED|"
        r"SSER))\)|(Dares|Drees|Depp|Sies)\b",
        name,
    ):
        return m.group(1) or m.group(2)
    if "SciencesPo" in name:
        return "Sciences Po"
    if "DEPSD" in name:
        return "Ministère de la Culture"
    return re.sub(r"^SSM ", "", name).split(" - ")[0]


def parse_cnis_card(row: dict, page: str) -> dict | None:
    dates = re.search(r"Du (\d\d/\d\d/\d{4}).{0,40}?au (\d\d/\d\d/\d{4})", page, re.S)
    unit = re.search(r"Unité enquêtée</b>\s*<span[^>]*>(.*?)</span>", page, re.S)
    if not dates or (unit and not re.search(r"Individu|Ménage", unit.group(1))):
        return None
    end = iso(dates.group(2))
    if end < dt.date.today().isoformat():
        return None
    field = re.search(r"Champ statistique</h3>.*?<p>(.*?)</p>", page, re.S)
    ident = row["url"].rstrip("/").rsplit("/", 1)[1]
    return item(
        "cnis",
        ident,
        "enquete",
        SURVEYS.get(ident) or survey_name(row["name"]),
        u=row["url"],
        o=producer_name(row["producer"]),
        d=iso(dates.group(1)),
        e=end,
        w=row["theme"],
        f=clean(field.group(1))[:220] if field else "",
    )


def fetch_labs(net: Net) -> list[dict]:
    """Справочник лабораторий: из него берём только сайт и город для лабораторий, где пишут диссертации."""
    return net.json(
        ESR + "fr-esr-structures-recherche-publiques-actives/exports/json",
        select="libelle,sigle,site_web,commune",
    )


LAB_STOP = {
    "de",
    "des",
    "du",
    "d",
    "l",
    "la",
    "le",
    "les",
    "et",
    "en",
    "sur",
    "a",
    "pour",
    "laboratoire",
    "centre",
    "institut",
    "recherche",
    "recherches",
    "umr",
    "ur",
    "ea",
    "ulr",
}


def lab_key(name: str) -> frozenset:
    name = re.sub(r"\([^)]*\)", " ", name)
    return frozenset(w for w in fold(name).split() if w not in LAB_STOP and not w.isdigit() and len(w) > 1)


def directory_index(directory: list[dict]) -> dict[frozenset, dict]:
    """Ключ → строка справочника. Неоднозначные ключи выбрасываем: лучше без сайта, чем с чужим."""
    index, twice = {}, set()
    for row in directory:
        key = lab_key(row.get("libelle") or "")
        if len(key) < 2:
            continue
        if key in index and index[key].get("site_web") != row.get("site_web"):
            twice.add(key)
        index.setdefault(key, row)
    return {k: v for k, v in index.items() if k not in twice}


def find_lab(key: frozenset, index: dict[frozenset, dict], acronym: str = "") -> dict:
    if key in index:
        return index[key]
    # То же сокращение и общие слова: «AGIR» есть и у агрономов, и у медиков.
    same = [
        (other, row)
        for other, row in index.items()
        if len(acronym) >= 4
        and fold(row.get("sigle") or "") == acronym
        and len(key & other) >= (1 if len(acronym) > 4 else 2)
    ]
    if len(same) == 1:
        return same[0][1]
    near = [
        row
        for other, row in index.items()
        if min(len(key), len(other)) >= 3
        and (key <= other or other <= key)
        and abs(len(key) - len(other)) <= 2
        and (not acronym or fold(row.get("sigle") or "") in ("", acronym))
    ]
    # Сокращения разные, а в адресе сайта лаборатории виден чужой: CEPEL и ceraps.univ-lille.fr.
    if (
        len(near) == 1
        and acronym
        and not near[0].get("sigle")
        and acronym not in fold(near[0].get("site_web") or "")
    ):
        return {}
    return near[0] if len(near) == 1 else {}


def build_labs(theses: list[dict], directory: list[dict]) -> list[dict]:
    index = directory_index(directory)
    groups: dict[frozenset, list[dict]] = {}
    for t in theses:
        if t.get("l") and len(key := lab_key(t["l"])) >= 1:
            groups.setdefault(key, []).append(t)
    out = []
    for key, rows in groups.items():
        if len(rows) < 2:
            continue
        name = Counter(r["l"] for r in rows).most_common(1)[0][0]
        source_name = Counter(r.get("raw") or r["l"] for r in rows).most_common(1)[0][0]
        for r in rows:  # в списке у всех диссертаций то же название, что у лаборатории
            r["l"] = name
        acronym = re.search(r"\(([\w.&-]{2,15})\)$", name)
        row = find_lab(key, index, fold(acronym.group(1)) if acronym else "")
        site = PLACES["lab_sites"].get(name) or row.get("site_web") or ""
        if re.match(r"https?://(?:www\.)?cnrs\.fr", site):  # общий адрес CNRS, а не лаборатории
            site = ""
        city = Counter(r["p"] for r in rows if r.get("p")).most_common(1)
        words = " | ".join(r["t"] + " " + r.get("w", "") for r in rows)
        out.append(
            item(
                "theses",
                "lab-" + "-".join(sorted(key))[:80],
                "labo",
                name,
                o=Counter(r["o"] for r in rows).most_common(1)[0][0],
                p=city[0][0] if city else "",
                c=len(rows),
                a=row.get("sigle") or "",
                w=words,
                u=site
                if site.startswith(("http://", "https://"))
                else "https://theses.fr/resultats?q=" + urllib.parse.quote(f'"{source_name}"'),
            )
        )
    return out


# --- США, Канада, Великобритания, Австралия ----------------------------------------------------

NSF = "https://api.nsf.gov/services/v1/awards.json"
SOCIAL_EN = re.compile(
    r"sociolog|social|societ|inequal|migra|immigra|gender|famil|race|racial|poverty|labor|work|"
    r"communit|demograph|crim|polic|health|educat|religio|politic|network",
    re.I,
)


def fetch_nsf(net: Net) -> list[dict]:
    rows = {}
    fields = "id,title,awardeeName,awardeeStateCode,startDate,expDate,fundProgramName,orgLongName"
    for name, value in (
        ("fundProgramName", "Sociology"),
        ("keyword", '"sociology"'),
        ("keyword", "sociological"),
    ):
        offset, total = 0, 1
        while offset < total and offset < 1000:
            page = net.json(
                NSF, ActiveAwards="true", rpp=25, offset=offset, printFields=fields, **{name: value}
            )
            total = page["response"].get("metadata", {}).get("totalCount", 0)
            for award in page["response"].get("award", []):
                rows[award["id"]] = award
            offset += 25
    return parse_nsf(list(rows.values()))


def parse_nsf(rows: list[dict]) -> list[dict]:
    out = []
    for r in rows:
        core = "Sociology" in (r.get("fundProgramName") or "")
        social = "Social, Behav" in (r.get("orgLongName") or "")
        if core or (social and SOCIAL_EN.search(r["title"])):
            title = re.sub(
                r"^(Collaborative Research|CAREER|Doctoral Dissertation Research|Conference|RAPID|EAGER)"
                r"\s*:\s*",
                "",
                clean(r["title"]),
            )
            out.append(
                item(
                    "nsf",
                    r["id"],
                    "projet",
                    title,
                    o=clean(r["awardeeName"]),
                    p="US",
                    d=iso(r["startDate"], "mdy"),
                    e=iso(r["expDate"], "mdy"),
                )
            )
    unique = {}
    for r in out:  # один совместный проект часто записан на несколько университетов
        unique.setdefault(fold(r["t"]), r)
    return list(unique.values())


GTR = "https://gtr.ukri.org/find-research-and-innovation/explore-what-weve-funded/projects"
GTR_QUERIES = ("sociology", "sociological", '"social inequality"', '"family sociology"')
# Служебные названия стипендий вместо темы: «PhD Sociology Social Policy».
GTR_GENERIC = re.compile(
    r"^(?:(?:mphil|phd|dphil|mres|1|3|in|and|the|of|studies?|social|sociology|policy|work|research|"
    r"criminology|demography|anthropology|studentship|pathway|programme|education|methods|"
    r"politics|science|sciences|at|university|esrc|msc|ma|media)[\s/,&:+()-]*)+$",
    re.I,
)


def fetch_ukri(net: Net) -> list[dict]:
    rows = {}
    for query in GTR_QUERIES:
        page, total = 1, 1
        while (page - 1) * 100 < total and page <= 8:
            text = net.get(
                GTR
                + "?"
                + urllib.parse.urlencode({"q": query, "status": "Active", "size": 100, "page": page})
            )
            total = int((re.search(r"Projects \(([\d,]+)\)", text) or [0, "0"])[1].replace(",", ""))
            for r in parse_ukri(text):
                rows[r["i"]] = r
            page += 1
    return list(rows.values())


def parse_ukri(page: str) -> list[dict]:
    out = []
    for li in re.findall(r'<li class="gtr-result".*?</li>', page, re.S):
        link = re.search(
            r'href="/find-research-and-innovation/project/([0-9a-f-]{36})"[^>]*>(.*?)</a>', li, re.S
        )
        facts = {
            clean(k).rstrip(":"): clean(v)
            for k, v in re.findall(r"<dt[^>]*>(.*?)</dt>\s*<dd[^>]*>(.*?)</dd>", li, re.S)
        }
        if link:
            out.append(ukri_item(link.group(1), link.group(2), facts))
    return [r for r in out if r]


def ukri_item(ident: str, title: str, facts: dict) -> dict | None:
    title = clean(title)
    # В ячейке организации бывает и руководитель: «Birkbeck CollegeProject manager:Имя Фамилия».
    org = facts.get("Lead research organisation") or facts.get("Lead participant") or ""
    org = re.split(
        r"\s*(?:Project|Principal|Lead|Programme)?\s*(?:manager|lead|investigator|director)\s*:",
        org,
        flags=re.I,
    )[0]
    funder = facts.get("Funder", "")
    social = re.search(r"ESRC|AHRC|UKRI|FLF", funder) or ("HEG" in funder and SOCIAL_EN.search(title))
    if GTR_GENERIC.match(title) or not social:
        return None
    start, end = month_range(facts.get("Study period") or facts.get("Funded period") or "")
    kind = "these" if "Study period" in facts else "projet"
    return item(
        "ukri",
        ident,
        kind,
        title,
        p="GB",
        d=start,
        e=end,
        o=institution_only(org),
    )


SSHRC = "https://sshrc-crsh.canada.ca"
SOCIAL_CA = re.compile(
    r"sociolog|inequal|inequit|migra|immigra|refugee|diaspora|racial|racis|gender|women|queer|lgbt|trans |"
    r"famil|parent|"
    r"poverty|homeless|housing|precar|labour|worker|employment|ageing|aging|older adults|youth|working class|"
    r"social (?:movement|class|capital|network|mobility|support|inclusion|cohesion|justice|isolation)|"
    r"polic(?:e|ing)|incarcerat|prison|settler|solidarit|stigma|care ?giv|carework|care work|masculinit|"
    r"marriage|fertility",
    re.I,
)


def fetch_sshrc(net: Net) -> list[dict]:
    index = net.get(SSHRC + "/en/competition-results/award-recipients.aspx")
    out: list[dict] = []
    pages = re.findall(
        r'href="(/en/competition-results/award-recipients/(\d{4})/'
        r"(?:insight-development-grants|insight-grants|partnership-grants|partnership-development-grants)"
        r'\.aspx)"',
        index,
    )
    for path, year in dict.fromkeys(pages):
        if int(year) >= 2024:  # без сдвига по годам: гранты идут до семи лет, законченные уходят по сроку
            out += parse_sshrc(net.get(SSHRC + path), int(year), SSHRC + path)
    return out


def parse_sshrc(page: str, year: int, url: str) -> list[dict]:
    """Две вёрстки: списки dt/dd (с 2025) и таблицы th/td (раньше). Имя заявителя отбрасываем сразу."""
    out, org, title = [], "", ""
    pairs = re.findall(r"<dt[^>]*>\s*(Applicant|Title|Years)\s*</dt>\s*<dd[^>]*>(.*?)</dd>", page, re.S)
    if not pairs:
        pairs = [
            (k, v.replace("</td>", "; "))
            for k, v in re.findall(r"<th[^>]*>\s*(Applicant|Title|Years)\s*</th>(.*?)</tr>", page, re.S)
        ]
    for key, value in pairs:
        value = clean(value).strip("; ")
        if key == "Applicant":
            org, title = canadian_org(value), ""
        elif key == "Title":
            title = value
        elif title and SOCIAL_CA.search(title):
            years = int(value) if value.isdigit() else 0
            out.append(sshrc_item(title, org, year, years, url))
    return out


def canadian_org(value: str) -> str:
    """«Фамилия, Имя; Университет» → университет. Нет точки с запятой: берём часть со словом University."""
    if ";" in value:
        value = value.split(";")[-1].strip()
    parts = [p.strip() for p in value.split(",")]
    if len(parts) > 1:
        value = next(
            (p for p in parts if re.search(r"universit|college|institut|school|cegep|cégep", p, re.I)), ""
        )
    return value


def sshrc_item(title: str, org: str, year: int, years: int, url: str) -> dict:
    return item(
        "sshrc",
        fold(title).replace(" ", "-")[:90],
        "projet",
        title,
        o=institution_only(org),
        p="CA",
        d=str(year),
        e=f"{year + years}-12-31" if years else "",
        u=url,
    )


ARC = "https://dataportal.arc.gov.au/RGS/API/grants"


def fetch_arc(net: Net) -> list[dict]:
    """Гранты Australian Research Council с основным кодом 4410 «Sociology». Новые идут первыми."""
    out, page = [], 1
    while page <= 25:
        data = net.json(ARC, **{"page[size]": 100, "page[number]": page})
        for g in data.get("data", []):
            a = g["attributes"]
            if (a.get("primary-field-of-research") or "").startswith("4410") and a.get(
                "grant-status"
            ) == "Active":
                out.append(
                    item(
                        "arc",
                        g["id"],
                        "projet",
                        a["grant-title"],
                        o=a.get("grantee"),
                        p="AU",
                        d=str(a.get("funding-commencement-year") or ""),
                        e=iso(a.get("anticipated-end-date")),
                    )
                )
        if page >= data.get("meta", {}).get("total-pages", 1):
            break
        page += 1
    return out


# --- Россия -----------------------------------------------------------------------------------

RSCF = "https://rscf.ru"
# За один запрос портал отдаёт до 25 карточек, поэтому спрашиваем по словам и оставляем
# раздел классификатора 08-300 «Социология».
RSCF_WORDS = (
    "социология интервью миграция мигранты семья молодежь труд занятость неравенство город демография "
    "рождаемость смертность этнос гендер ценности идентичность поколение бедность доверие старение пожилые "
    "религия цифровизация студенты волонтеры инвалидность профессия потребление благополучие родительство "
    "институты регион здоровье культура"
).split() + ["социальные сети", "качество жизни", "социальный капитал", "общественное мнение"]


def fetch_rscf(net: Net) -> list[dict]:
    start = net.get(RSCF + "/project/")
    token = re.search(r"bitrix_sessid['\"]?\s*:\s*['\"](\w+)", start)
    if not token:
        raise RuntimeError("РНФ: на странице поиска нет ключа сеанса")
    rows, year = {}, dt.date.today().year
    for y in (year, year - 1, year - 2):
        for word in RSCF_WORDS:
            answer = json.loads(
                net.get(
                    RSCF
                    + "/bitrix/services/main/ajax.php?mode=class&nav=page-1&c=moveup%3Aproject&action=search",
                    data={
                        "year": y,
                        "contest": "",
                        "area": "08",
                        "region": "",
                        "priority": "",
                        "keywords": word,
                        "applicant": "",
                        "org": "",
                    },
                    headers={
                        "Bx-ajax": "true",
                        "X-Bitrix-Csrf-Token": token.group(1),
                        "X-Bitrix-Site-Id": "s1",
                    },
                )
            )
            for r in parse_rscf_table((answer.get("data") or {}).get("html") or ""):
                rows[r["id"]] = r
    return parse_rscf(list(rows.values()))


def parse_rscf_table(table: str) -> list[dict]:
    out = []
    for tr in re.findall(r"<tr[^>]*>(.*?)</tr>", table, re.S):
        cells = re.findall(r"<td[^>]*>(.*?)</td>", tr, re.S)
        if len(cells) >= 6 and (ident := re.search(r"\d\d-\d\d-\d{5}", cells[1])):
            title = re.split(r"<br\s*/?>|</a>|</p>|</div>", cells[2].strip())[0]
            out.append(
                {
                    "id": ident.group(),
                    "t": clean(title),
                    "codes": clean(cells[3]),
                    "k": clean(cells[4]),
                    "o": clean(cells[5]),
                }
            )
    return out


def russian_org(name: str) -> str:
    """«Федеральное государственное бюджетное учреждение науки …» → название без казённого начала."""
    name = re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", name or ""))).strip()
    if quoted := re.search(r'"(.+)"', name):
        name = quoted.group(1).replace('"', "")
    name = re.sub(r"^.*?(?:образования|учреждение науки|наук[аи]|учреждение)\s+(?=[А-ЯЁ])", "", name)
    for long, short in PLACES["russia"].items():
        if long.lower() in name.lower():
            return short
    return name[:1].upper() + name[1:]


def parse_rscf(rows: list[dict]) -> list[dict]:
    out = []
    for r in rows:
        if not re.search(r"основной:\s*08-30[0-6]", r.get("codes") or "", re.I):
            continue
        year = 2000 + int(r["id"][:2])
        # Срока в таблице нет. Гранты малых групп двухлетние, остальные трёхлетние и длиннее: по истечении
        # этого времени проект с витрины уходит. Дату окончания на странице не показываем: её нет в источнике.
        years = 2 if "малыми отдельными" in (r.get("k") or "").lower() else 3
        if year + years > dt.date.today().year:
            out.append(item("rscf", r["id"], "projet", r["t"], o=russian_org(r["o"]), p="RU", d=str(year)))
    return out


# --- Сборка -----------------------------------------------------------------------------------

LANG_SOURCES = {
    "fr": ("theses", "cnis", "anr", "horizon", "iresp"),
    "en": ("nsf", "ukri", "sshrc", "arc"),
    "ru": ("rscf",),
}
# Только по имени (--only …): портал ARC ни разу не проверен вживую, а theses.fr не принимает соединения
# от серверов GitHub (проверено 30.12.2026), его обходим отдельно, с обычного компьютера.
ON_REQUEST = {"arc", "theses"}
FETCH = {
    "theses": fetch_theses,
    "cnis": fetch_cnis,
    "anr": fetch_anr,
    "horizon": fetch_horizon,
    "iresp": fetch_iresp,
    "nsf": fetch_nsf,
    "ukri": fetch_ukri,
    "sshrc": fetch_sshrc,
    "arc": fetch_arc,
    "rscf": fetch_rscf,
}


def load_themes() -> dict:
    with open(HERE / "themes.toml", "rb") as f:
        themes = tomllib.load(f)
    return {
        lang: [(slug, re.compile(rf"\b(?:{pattern})", re.I)) for slug, pattern in group.items()]
        for lang, group in themes["words"].items()
    }


THEMES = load_themes()


FRENCH = re.compile(r"\b(?:les|des|une|dans|aux|du|chez|sur|et|au|en|le|la)\b", re.I)
ENGLISH = re.compile(r"\b(?:the|of|and|in|to|for|with|on|an|from|by)\b", re.I)


RARE_FIRST = (
    "religion numerique justice savoirs inegalites migrations economie ecole genre culture famille "
    "environnement ville sante travail politique"
).split()


def tag(record: dict, lang: str) -> list[str]:
    """До трёх тем. Слово в названии весит втрое больше слова из списка ключевых."""
    # В Канаде часть проектов на французском, во Франции часть диссертаций на английском.
    if lang != "ru":
        french, english = len(FRENCH.findall(record["t"])), len(ENGLISH.findall(record["t"]))
        lang = "fr" if french > english else "en" if english > french else lang
    title = record["t"]
    if lang == "fr":  # «Etat», «Economie», «Ecologisation» без знака над заглавной
        title = re.sub(
            r"\bE(?=tat|cole|colo|cono|duca|nerg|lect|glis|tudia|pid[ée]m|l[èe]ve|lite|vang)", "É", title
        )
    score = Counter()
    for slug, rx in THEMES[lang]:
        found = {m.group().lower() for m in rx.finditer(title)}
        rest = [m.group().lower() for m in rx.finditer(record.get("w", ""))]
        if points := 3 * len(found) + (len(rest) if record["k"] == "labo" else len(set(rest) - found)):
            score[slug] = points
    # При равенстве вперёд идёт более редкая тема: частая и так заметна, а «религию» легко потерять.
    return sorted(score, key=lambda slug: (-score[slug], RARE_FIRST.index(slug)))[:3]


def excluded(source: str) -> set[str]:
    with open(HERE / "curated.toml", "rb") as f:
        return set(tomllib.load(f).get("exclude", {}).get(source, []))


def curated(lang: str) -> list[dict]:
    with open(HERE / "curated.toml", "rb") as f:
        rows = tomllib.load(f).get(lang, [])
    today = dt.date.today().isoformat()
    # x: день, после которого ручную запись нужно перепроверить; до проверки она не показывается.
    return [
        {**{k: v for k, v in r.items() if k != "x"}, "s": "manuel"}
        for r in rows
        if min(r.get("e", "9999"), r.get("x", "9999")) >= today
    ]


def merge(lang: str, fresh: dict[str, list[dict] | None], old: dict, today: str) -> dict:
    """Новые данные поверх старых. fresh[источник] = None: источник не ответил, остаётся прежнее."""
    before: dict[str, list[dict]] = {}
    for r in old.get("items", []):
        before.setdefault(r["s"], []).append(r)
    seen = {(r["s"], r["i"]): r.get("n") for r in old.get("items", [])}
    items, sources, notes, titles = [], {}, [], set()
    for name in LANG_SOURCES[lang]:
        rows, last = fresh.get(name), old.get("sources", {}).get(name, {})
        previous = before.get(name, [])
        base = [r for r in previous if r["k"] != "labo" and not r.get("m")]
        got = None if rows is None else [r for r in rows if r["k"] != "labo"]
        few = bool(base) and got is not None and len(got) < KEEP_SHARE * len(base)
        low = last.get("low", 0) + 1 if few else 0
        # Пустой ответ не принимаем никогда: так выглядит сменившаяся вёрстка источника.
        if got is None or (few and (not got or low < LOW_LIMIT)):
            if name in fresh:
                notes.append(
                    f"{name}: "
                    + ("не ответил" if rows is None else f"вернул {len(got)} вместо {len(base)}")
                    + ", оставлены прежние записи"
                )
            rows, updated = previous, last.get("updated", "")
            low = low or last.get("low", 0)
        else:
            updated = today
            # Источник иногда отдаёт не всё: пропавшая запись ждёт ещё несколько проверок.
            here = {r["i"] for r in rows}
            rows = rows + [
                dict(r, m=r.get("m", 0) + 1)
                for r in previous
                if r["i"] not in here and r.get("m", 0) + 1 < MISSES and (r["k"] != "labo")
            ]
            low = 0
        rows = [r for r in rows if r.get("e", "9999") >= today]
        first_time = not previous
        kept = {}
        rows.sort(key=lambda r: (r["s"], r["i"]) not in seen)  # из двух номеров остаётся уже известный
        for r in rows:
            r = dict(r)
            title = title_key(r["t"]) if r["k"] != "labo" else ""
            if title and title in titles:
                continue
            titles.add(title)
            known = seen.get((r["s"], r["i"]))
            if not first_time and r["k"] != "labo" and (r["s"], r["i"]) not in seen:
                r["n"] = today
            elif known:
                r["n"] = known
            if r.get("o"):
                r["o"] = PLACES["organisations"].get(fold(r["o"]), r["o"])
            if "h" not in r:
                r["h"] = tag(r, lang)
            for key in ("w", "f", "raw"):
                r.pop(key, None)
            if r.get("n") and (dt.date.fromisoformat(today) - dt.date.fromisoformat(r["n"])).days > NEW_DAYS:
                del r["n"]
            kept[r["i"]] = r
        items += kept.values()
        if kept or updated:
            sources[name] = {"updated": updated, "count": sum(r["k"] != "labo" for r in kept.values())}
            if low:
                sources[name]["low"] = low
    hand = curated(lang)
    known_titles = {fold(r["t"]) for r in items}
    # Проект добавлен руками, а потом появился в открытых данных: остаётся запись из источника.
    known_acronyms = {(fold(r["a"]), r.get("d", "")[:4]) for r in items if r.get("a")}
    hand = [
        r
        for r in hand
        if fold(r["t"]) not in known_titles
        and (fold(r.get("a", "")), r.get("d", "")[:4]) not in known_acronyms
    ]
    for r in hand:
        r.setdefault("h", tag(r, lang))
        r.pop("w", None)
    items += hand
    items.sort(key=lambda r: (r.get("n", ""), r.get("d", "")), reverse=True)
    return {
        "lang": lang,
        "updated": max([s["updated"] for s in sources.values()] or [today]),
        "sources": sources,
        "items": items,
        "notes": notes,
    }


def combine(first: dict, second: dict, today: str) -> dict:
    """Два файла одного языка: каждый источник берём оттуда, где он новее, при равенстве из второго.

    Нужно при выкладке: робот каждый день обновляет всё, кроме theses.fr, а исправления диссертаций
    и ручные записи приходят со сборкой сайта. Раньше более новый файл побеждал целиком.
    """
    names = {**first["sources"], **second["sources"]}
    day = {n: [d["sources"].get(n, {}).get("updated", "") for d in (first, second)] for n in names}
    items = [r for r in first["items"] if r["s"] in day and day[r["s"]][0] > day[r["s"]][1]]
    items += [r for r in second["items"] if r["s"] not in day or day[r["s"]][0] <= day[r["s"]][1]]
    ends = fixes("anr_end")  # у прежнего робота сроков ANR могло не быть
    items = [{**r, "e": ends[r["i"]]} if r["s"] == "anr" and r["i"] in ends else r for r in items]
    items = [r for r in items if r.get("e", "9999") >= today]
    items.sort(key=lambda r: (r.get("n", ""), r.get("d", "")), reverse=True)
    sources = {n: dict((first if a > b else second)["sources"][n]) for n, (a, b) in day.items()}
    for n in sources:
        sources[n]["count"] = sum(r["s"] == n and r["k"] != "labo" for r in items)
    return {**second, "updated": max(first["updated"], second["updated"]), "sources": sources, "items": items}


def save(path: Path, data: dict) -> bool:
    """Записать, если изменились записи или даты. Одна запись на строку: в git видна правка."""
    head = {k: v for k, v in data.items() if k not in ("items", "notes")}
    lines = ",\n".join(json.dumps(r, ensure_ascii=False, separators=(",", ":")) for r in data["items"])
    text = json.dumps(head, ensure_ascii=False)[:-1] + ', "items": [\n' + lines + "\n]}\n"
    if path.is_file() and path.read_text("utf-8") == text:
        return False
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, "utf-8")
    return True


def labs_or_known(net: Net, theses: list[dict], old: dict) -> list[dict]:
    """Лаборатории. Справочник не ответил: остаются прежние, а диссертации всё равно обновляются."""
    try:
        return build_labs(theses, fetch_labs(net))
    except Exception as error:
        print(f"::warning::справочник лабораторий: {type(error).__name__}: {error}")
        return [r for r in old.get("items", []) if r["k"] == "labo"]


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--data", required=True, type=Path, help="папка с fr.json, en.json, ru.json")
    parser.add_argument("--only", default="", help="источники через запятую")
    parser.add_argument(
        "--combine", type=Path, help="не обходить источники, а дополнить --data из этой папки"
    )
    args = parser.parse_args()
    today = dt.datetime.now(dt.UTC).date().isoformat()
    if args.combine:
        for lang in LANG_SOURCES:
            other, path = args.combine / f"{lang}.json", args.data / f"{lang}.json"
            if other.is_file() and "items" in (robot := json.loads(other.read_text("utf-8"))):
                save(path, combine(robot, json.loads(path.read_text("utf-8")), today))
        return 0
    only = {s for s in args.only.split(",") if s}
    if unknown := only - set(FETCH):
        parser.error(f"нет таких источников: {', '.join(sorted(unknown))}")
    net, failures, asked = Net(), 0, 0
    for lang, names in LANG_SOURCES.items():
        path = args.data / f"{lang}.json"
        old = json.loads(path.read_text("utf-8")) if path.is_file() else {}
        fresh: dict[str, list[dict] | None] = {}
        for name in names:
            if name not in only if only else name in ON_REQUEST:
                continue
            asked += 1
            try:
                fresh[name] = FETCH[name](net)
                if name == "theses":
                    fresh[name] += labs_or_known(net, fresh[name], old)
                if name == "anr":
                    fresh[name] = with_anr_ends(net, fresh[name], old)
                print(f"{name}: {len(fresh[name])}")
            except Exception as error:  # один упавший источник не должен останавливать остальные
                fresh[name] = None
                failures += 1
                print(f"{name}: ошибка: {type(error).__name__}: {error}", file=sys.stderr)
        data = merge(lang, fresh, old, today)
        for note in data["notes"]:
            print(f"::warning::{note}")
        print(f"{lang}: {len(data['items'])} записей, {'записано' if save(path, data) else 'без изменений'}")
    return 1 if asked and failures == asked else 0


if __name__ == "__main__":
    sys.exit(main())
