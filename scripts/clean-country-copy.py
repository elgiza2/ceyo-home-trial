#!/usr/bin/env python3
"""Scrub stale pricing copy from the raw generated country data.

The generated src/components/countries/data/*.json files still contained the
cancelled 3-day trial and public token wording/numbers (incl. de/el/nl/sv
variants and broken leftovers like "Plus , Pro , Ultra tokens a day" from an
old number-stripper). The serve-time sanitizer (cleanCountryData in
countries/shared.ts) already replaced such fields, but raw data must be
clean too so no future code path can leak it into meta/JSON-LD/snippets.

Sentence-level: stale sentences are replaced once per field with a neutral
"free to start, no card" line in the page language; the rest of the field is
preserved. Idempotent — re-running changes nothing. Identity/asset fields
(code/lang/dir/flag/images/landmarks) are never rewritten.
"""
import json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parents[1]
DATA = ROOT / "src/components/countries/data"
SKIP = {"code", "lang", "dir", "flag", "images", "landmarks"}

FREE = {
    "en": "Free to start, no card.",
    "ar": "ابدأ مجانًا من غير بطاقة.",
    "de": "Kostenlos starten, ohne Karte.",
    "el": "Ξεκινήστε δωρεάν, χωρίς κάρτα.",
    "nl": "Gratis starten, zonder kaart.",
    "sv": "Börja gratis, inget kort krävs.",
    "fr": "Commencez gratuitement, sans carte.",
    "es": "Empieza gratis, sin tarjeta.",
    "pt": "Comece grátis, sem cartão.",
    "ru": "Начните бесплатно, без карты.",
    "tr": "Ücretsiz başlayın, kart gerekmez.",
    "hi": "मुफ़्त शुरू करें, कार्ड की ज़रूरत नहीं।",
    "zh": "免费开始，无需银行卡。",
}

# A sentence is stale if it mentions the cancelled trial, token allowances,
# or a card being charged when a trial ends. Mirrors STALE_PRICING in
# countries/shared.ts (keep the day/token stems in sync).
STALE = re.compile(
    r"3\s*[-–]?\s*(?:day|dies|ditë|ditore|ditës|dias|días|jours|tage|tägig|giorni|дн|dni|zile|dage|dagar|dagen|gün|hari|araw|ngày|วัน|दिन|天|日間|일|أيام|ايام|روز|ימים|dana|denní|dny|dní|päeva|dienas|dienų|ημ[έε]ρ|päiv|daags|dnevn|денн|дзён|dager|daga|napos|nap|diena|maalmood|օրյա|օր|დღე|kun|kunun|dita|ditësh)"
    r"|three[- ]day|٣\s*(?:أيام|ايام)"
    r"|tokens?|tók\w*|jetons?|токен|توكن|توکن|词元|トークン|토큰|टोकन|টোকেন|ٹوکن|โทเคน|թոքեն|ტოკენ|žeton|tocyn|tákn|tokenë|tokeni|tokenu|tokena|tokenov|tokenů|tokenit|tokenų|tokenia|tokenów|tokenuri"
    r"|\b1[.,\s]000[.,\s]000\b"
    r"|Plus\s*,\s*Pro\s*,?\s*(?:and|e|y|et|und|i|și|و)?\s*Ultra"
    r"|card (?:is |will be )?charged|charged (?:only )?(?:when|after|once)|Karte wird .*belastet|χρεώνεται|belastet, wenn|belastet, sofern",
    re.I,
)
SENTENCE = re.compile(r"[^.!?。]+[.!?。]?\s*")


def clean_field(text: str, lang: str) -> str:
    if not STALE.search(text):
        return text
    free = FREE.get(lang, FREE["en"])
    protected = re.sub(r"(\d)\.(\d)", r"\1<dot>\2", text)
    out, inserted = [], False
    for part in SENTENCE.findall(protected):
        if STALE.search(part):
            if not inserted:
                out.append(free + " ")
                inserted = True
            continue
        out.append(part)
    cleaned = re.sub(r"\s{2,}", " ", "".join(out)).strip().replace("<dot>", ".")
    # A field that was only stale copy becomes just the neutral line.
    return cleaned or free


def walk(value, lang):
    if isinstance(value, str):
        return clean_field(value, lang)
    if isinstance(value, list):
        return [walk(v, lang) for v in value]
    if isinstance(value, dict):
        return {k: (v if k in SKIP else walk(v, lang)) for k, v in value.items()}
    return value


def main():
    changed_files = changed_fields = 0
    for path in sorted(DATA.glob("*.json")):
        data = json.loads(path.read_text())
        cleaned = walk(data, data.get("lang", "en"))
        if cleaned != data or path.read_text() != json.dumps(cleaned, ensure_ascii=False) + "\n":
            # Country data ships as compact one-line JSON; keep that format
            # so the diff stays reviewable.
            path.write_text(json.dumps(cleaned, ensure_ascii=False) + "\n")
            changed_files += 1
    # Verify: no stale sentence may remain anywhere in copy fields.
    leftovers = []
    for path in sorted(DATA.glob("*.json")):
        data = json.loads(path.read_text())
        blob = json.dumps({k: v for k, v in data.items() if k not in SKIP}, ensure_ascii=False)
        if STALE.search(blob):
            leftovers.append(path.name)
    print(f"cleaned {changed_files} country files; stale leftovers: {leftovers or 'none'}")
    if leftovers:
        raise SystemExit(1)


if __name__ == "__main__":
    main()
