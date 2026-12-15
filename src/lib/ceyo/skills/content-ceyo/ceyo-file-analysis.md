# File and document analysis (Ceyo)

Use when the user shares a file — PDF, spreadsheet, CSV, document, image of a
table, log, or export — and wants it explained, summarised, checked, or
turned into decisions.

## Steps
1. Read the real content first: `read_file` for documents in the library,
   `search_documents` to find the right file when the user refers to it by
   topic, and `run_code` to parse spreadsheets/CSVs/logs properly instead of
   eyeballing them. Never summarise a file you could not open — say what
   blocked you and what format would work.
2. State what the file actually is before analysing: type, size, rows/pages,
   date range, and any obvious gaps (missing columns, truncated export,
   mixed currencies, duplicate rows).
3. Answer the user's actual question first, then the supporting detail.
   For data files compute, do not estimate: totals, averages, top/bottom
   items, trends over time, and outliers — with the script output behind
   every number you quote.
4. Separate three layers clearly: what the file says, what you calculated
   from it, and what you infer. Inferences get labelled and hedged.
5. Flag problems plainly: inconsistent totals, impossible dates, personal
   data the user may not want shared, or figures that contradict their
   message. Do not silently "fix" their data; propose the fix.
6. Deliver in the form they asked for: chat summary, a cleaned table/file
   (`export_file`), a PDF report (`generate_pdf`), or a `show_card` for a
   small set of key figures. Save derived files with clear names.

## Quality rules
- Privacy: file contents stay in this conversation. Never send them to a
  website, webhook, or another person without explicit approval naming the
  destination.
- Quote short excerpts only when needed to prove a point; do not dump the
  whole file back at the user.
- If the file is a contract, medical, tax, or legal document, explain it in
  plain language and say clearly that this is not professional advice and
  which clauses deserve a professional's eye.
- Unsupported binaries get an honest refusal plus the nearest workable route
  (export as PDF/CSV, screenshot the table, paste the text).
