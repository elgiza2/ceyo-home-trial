#!/usr/bin/env python3
"""Recover the live guide source into the repo (22 Dec 2026 sitemap sync).

Live ceyo.si serves 600 guides: the repo seed batch (100, 2026-12-17)
plus five daily batches of 100 (2026-12-18..22) produced by the exact
deterministic algorithm in scripts/seo-daily.py. The repo only kept the
seed, so publishing it would have dropped 500 live URLs from the sitemap
(scripts/seo-sitemap-guard.mjs blocks that). This script reconstructs the
five live batches with seo-daily.py's own page() generator — no new
content is invented — and merges them into pages.json.

Safety contract:
- Dry-run by default; --write is required to touch pages.json.
- --check-live <sitemap.xml> verifies the reconstructed guide URLs and
  lastmod dates match a fetched live sitemap exactly (same order);
  run it against a fresh fetch before trusting a merge, and always run
  the drop guard before publishing.
- Refuses to overwrite an existing entry whose fields differ from the
  reconstruction (that would mean live/repo drifted in content, not
  just in count — resolve by hand, keep/merge/delete pass).
- Generation stays frozen: this only recovers already-live pages.
  Unfreezing seo-daily.py is a separate, reviewed decision.
"""
import argparse, importlib.util, json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
DATA = ROOT / "src/components/guides/pages.json"
SEED_DATE = "2026-12-17"
SYNC_DATES = ["2026-12-18", "2026-12-19", "2026-12-20", "2026-12-21", "2026-12-22"]
PER_DAY = 100

spec = importlib.util.spec_from_file_location("seo_daily", ROOT / "scripts/seo-daily.py")
seo = importlib.util.module_from_spec(spec)
spec.loader.exec_module(seo)


def daily_batch(pages, date):
    """One seo-daily.py run: same candidate order, score sort, 4-per-use-case cap."""
    have = {p["slug"] for p in pages}
    need = max(0, PER_DAY - sum(1 for p in pages if p["date"] == date))
    cands = []
    for intent in seo.INTENTS:
        for uc in seo.UC:
            for aud in [None] + seo.AUD:
                p = seo.page(intent, uc, aud, date)
                if p["slug"] not in have:
                    cands.append(p)
    cands.sort(key=lambda p: (-p["score"], p["slug"]))
    picked, seen_uc = [], {}
    for p in cands:
        if len(picked) >= need:
            break
        if seen_uc.get(p["useCase"], 0) >= 4:
            continue
        picked.append(p)
        seen_uc[p["useCase"]] = seen_uc.get(p["useCase"], 0) + 1
    for p in cands:  # top up if the spread filter starved the batch
        if len(picked) >= need:
            break
        if p not in picked:
            picked.append(p)
    return picked


def reconstruct(existing):
    seed = [p for p in existing if p["date"] == SEED_DATE]
    if len(seed) != PER_DAY:
        sys.exit(f"seed batch {SEED_DATE} must hold {PER_DAY} pages, found {len(seed)}")
    pages = list(seed)
    for date in SYNC_DATES:
        batch = daily_batch(pages, date)
        if len(batch) != PER_DAY:
            sys.exit(f"reconstruction for {date} produced {len(batch)}, expected {PER_DAY}")
        pages += batch
    return pages


def check_live(expected, sitemap_path):
    xml = pathlib.Path(sitemap_path).read_text()
    live = [
        (slug, lastmod)
        for slug, lastmod in re.findall(
            r"<loc>https://ceyo\.si/guides/([^<]+)</loc><lastmod>([^<]+)</lastmod>", xml
        )
    ]
    want = [(p["slug"], p["date"]) for p in expected]
    if live == want:
        print(f"check-live OK: {len(live)} live guide URLs match reconstruction exactly (order + lastmod)")
        return
    live_set, want_set = dict(live), dict(want)
    for slug in sorted(set(want_set) - set(live_set))[:10]:
        print(f"  reconstructed but not live: {slug}")
    for slug in sorted(set(live_set) - set(want_set))[:10]:
        print(f"  live but not reconstructed: {slug}")
    for slug in sorted(set(live_set) & set(want_set)):
        if live_set[slug] != want_set[slug]:
            print(f"  date mismatch {slug}: live {live_set[slug]} vs reconstructed {want_set[slug]}")
            break
    sys.exit(f"check-live FAILED: live {len(live)} guides vs reconstructed {len(want)}; do not merge")


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--write", action="store_true", help="merge missing live pages into pages.json")
    ap.add_argument("--check-live", metavar="SITEMAP_XML", help="verify reconstruction against a fetched live sitemap")
    args = ap.parse_args()

    existing = json.loads(DATA.read_text())
    expected = reconstruct(existing)
    by_slug = {p["slug"]: p for p in existing}
    conflicts = [p["slug"] for p in expected if p["slug"] in by_slug and by_slug[p["slug"]] != p]
    if conflicts:
        sys.exit(f"existing entries differ from reconstruction ({conflicts[:5]}…); resolve by hand, not merging")
    missing = [p for p in expected if p["slug"] not in by_slug]
    extra = [p["slug"] for p in existing if p["slug"] not in {e["slug"] for e in expected}]
    if extra:
        sys.exit(f"repo holds pages outside the live reconstruction ({extra[:5]}…); keep/merge/delete decision needed")

    if args.check_live:
        check_live(expected, args.check_live)
    print(f"repo guides: {len(existing)}  live reconstruction: {len(expected)}  missing: {len(missing)}")
    if not missing:
        print("already synced; nothing to do")
        return
    if not args.write:
        print("dry-run only; re-run with --write to merge (verify with --check-live first)")
        return
    DATA.write_text(json.dumps(expected, indent=1) + "\n")
    print(f"merged {len(missing)} live guides into {DATA.relative_to(ROOT)}; total {len(expected)}")


if __name__ == "__main__":
    main()
