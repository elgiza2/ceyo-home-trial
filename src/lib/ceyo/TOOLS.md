# Agent tools inventory

One map of every tool the agent can call, by surface. Keep it current:
`toolUtils.test.ts` fails if a catalogue tool is missing here, and
`catalogTools2.test.ts` pins the catalogue count. Counts below are the
registrations on each surface (names can repeat across surfaces; the
loop dedupes by name, first registration wins).

## Surfaces

| Surface | Where it lives | Sent to the model | Registrations |
| --- | --- | --- | --- |
| Core | `agentLoop.server.ts` (inline defs) | always | 5 |
| Computer | `agentLoop.server.ts` (`addComputerTool`) | always | 25 |
| Workspace + extra + Apify | `workspaceTools.ts` appends `extraTools.server.ts` + `apifyTools.server.ts` | always (per-bot skills can disable) | 38 + 13 + 6 |
| Catalogue | `catalogTools.server.ts` (+ pure logic in `toolUtils.ts`) | hidden until `find_tools` activates matches (max 5 per call, 15 per run) | 39 |

Total registrations: **126**; distinct tool names: **124**.

## Core (always on)
`web_search`, `news_search`, `read_url`, `run_code`, `show_card`

## Computer (always on)
`prepare_dev_env`, `prepare_media`, `search_stock_media`, `analyze_media`, `transcribe_words`, `inspect_media`, `make_promo_video`, `create_video_montage`, `create_voiceover`, `create_full_video`, `create_motion_video`, `generate_pdf`, `render_html_video`, `export_file`, `search_documents`, `browser`, `file_editor`, `grep_code`, `code_outline`, `git`, `export_project_zip`, `update_plan`, `find_tools`, `find_skills`, `load_skill`

## Workspace tools
`list_memories`, `remember`, `my_telegram_link`, `my_channel_code`, `calculate`, `forget`, `call_user`, `phone_call`, `save_file`, `read_file`, `routine_trigger_link`, `find_person`, `message_person`, `read_vault`, `request_secure_login`, `list_routines`, `create_routine`, `update_routine`, `delete_routine`, `set_routine_active`, `list_my_bots`, `create_team`, `create_bot`, `assign_bot_role`, `create_bot_group`, `delegate_to_bot`, `list_connected_accounts`, `find_integration_tools`, `connect_app`, `request_integration_action`, `generate_image`, `show_card`, `desktop_command`, `phone_control`, `wallet_overview`, `wallet_propose_send`, `wallet_propose_trade`, `ask_user`

## Extra keyless/service tools
`http_request`, `telegram_bot`, `host_telegram_bot`, `read_telegram_messages`, `publish_website`, `stop_telegram_bot`, `weather`, `exchange_rate`, `crypto_price`, `wikipedia`, `news_feed`, `qr_code`, `current_time`

## Apify tools
`apify_search`, `apify_actor_details`, `apify_run`, `apify_status`, `apify_results`, `apify_cancel`

## Catalogue tools (on demand via find_tools)
`read_url`, `github_repo`, `github_search`, `package_info`, `stackoverflow_search`, `arxiv_search`, `deep_research`, `hacker_news`, `mermaid_diagram`, `dispatch_webhook`, `dictionary`, `country_info`, `public_holidays`, `web_archive`, `ip_lookup`, `dns_lookup`, `book_search`, `air_quality`, `color_contrast`, `unit_converter`, `json_tools`, `text_stats`, `slugify_url`, `prayer_times`, `quran_ayah`, `earthquakes`, `universities`, `crossref_search`, `pubmed_search`, `npm_search`, `crate_info`, `github_user`, `recipe_search`, `food_barcode`, `tv_show`, `app_store_search`, `sunrise_sunset`, `wikidata_search`, `shorten_url`

## Adding a tool

1. Pick the surface: everyday/keyless lookups go to the catalogue
   (`catalogTools.server.ts`); anything needing the signed-in user's
   DB, vault, wallet or chat goes to `workspaceTools.server.ts` /
   `extraTools.server.ts`; computer/browser/file work goes to
   `agentLoop.server.ts` computer tools.
2. Pure maths/formatting belongs in `toolUtils.ts` (client-safe, no
   fetch/DB) with the thin `add(...)` wrapper in the catalogue file.
3. Name: snake_case, unique across every surface. Description: one
   plain sentence saying what it returns. Keywords: English + Arabic
   (Arabic queries must find it — `find_tools` folds Arabic spelling).
4. Bound every input (zod min/max), never log or return secrets, and
   gate anything that sends, spends or changes state behind the
   existing approval flows — catalogue utilities stay read-only/pure.
5. Tests: run-level cases in `toolUtils.test.ts` (or the surface's
   test file), update the pinned catalogue count in
   `catalogTools2.test.ts`, and add the name to the list above.

## Notes

- `read_url` exists both as a core def and a catalogue tool; the core
  one wins by name dedupe. `show_card` is defined in core and again in
  workspace tools for the same reason. Do not add a third registration
  of an existing name without removing the old one.
- The five everyday utilities (`color_contrast`, `unit_converter`,
  `json_tools`, `text_stats`, `slugify_url`) are computed locally in
  `toolUtils.ts` — no network, no key, deterministic output. Contrast
  checks for design work must use `color_contrast`, never estimates.
