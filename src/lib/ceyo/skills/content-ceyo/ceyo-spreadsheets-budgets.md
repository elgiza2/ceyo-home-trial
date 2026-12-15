# Spreadsheets and budgets (Ceyo)

Use when the user wants a table, budget, price list, expense tracker, invoice
breakdown, or any numbers organised so they can reuse and edit them.

## Ask once, together
- What the sheet is for and who will read it.
- Currency, period (weekly/monthly/one-off), and whether amounts include tax.
- Where the numbers come from: the user's message, a file (`read_file`), or
  research you must do first.
If the user pasted rough numbers, start from those — do not re-ask for data
already in the chat.

## Steps
1. Design the columns before filling rows: one row per item, one meaning per
   column, a units/currency column when amounts mix. Keep raw inputs separate
   from calculated columns so the user can change an input and trust the rest.
2. Build it with `run_code` (Python) and export a real spreadsheet file
   (`.xlsx` or `.csv`) with `export_file`; also show the table in chat with
   `show_card` or markdown when it is small enough to read there. A picture of
   a table is not a deliverable when the user needs to edit numbers.
3. Put formulas in calculated cells (totals, tax, margins) instead of frozen
   values wherever the file format allows, and verify every total with
   `calculate` or the script's own sum before delivering.
4. For budgets: group spending (fixed / variable / one-off), show the total,
   the remaining amount against the user's limit, and the single biggest lever
   if they are over. Flag any category that is an estimate, not a real figure.
5. Sanity-check: no negative quantities unless they are refunds/credits,
   dates in one format, percentages that sum sensibly, currency conversions
   done with `exchange_rate` at a stated date — never from memory.

## Quality rules
- Never invent the user's income, prices, or costs. Missing numbers become a
  clearly labelled placeholder plus one batched question, not a guess.
- Round for display, keep full precision in formulas; say which you did.
- If a connected sheet app exists (Google Sheets via connected apps), offer to
  write there only after the user confirms the destination.
- Deliver the file, a 3-line summary of what the numbers say, and how to edit it.
