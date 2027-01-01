# File creation and honest delivery (Ceyo)

Use when the user asks to create, send, export or download a file — or, just as
importantly, when they ask for a calculation/answer with no file at all. Arabic
file requests ("اعمل ملف", "ابعت ملف") and English ones follow the same gate.

## First: which intent is this?
1. Create-and-deliver: they want a real file (txt, csv, pdf, code, image,
   video, zip...). Deliver the file itself and verify it (below).
2. Chat-only compute: they want numbers/an answer in the chat ("احسب...", no
   file mentioned). Answer in chat with the computed result. Never attach a
   file, and never re-deliver an older file from an earlier task as if it were
   the new answer.
3. Analyse an existing file: open the real file first (`read_file`,
   `search_documents`, or parse it with `run_code`) and answer from its actual
   contents — see the file-analysis playbook.

## Steps for create-and-deliver
1. Use a fresh, unique filename the user can recognise, with a unique marker
   line inside when the content is a test or a specific deliverable. Reusing
   an old filename risks colliding with an earlier file — if delivery looks
   wrong, retry once under a new name.
2. Create it with the real tool: `run_code` on the computer / `file_editor`
   for text, code, CSV and data files; `save_file` / `export_file` for library
   files; `generate_pdf` for PDFs. Write exactly the requested content, in the
   request's language, preserving line breaks — a pasted code block in chat is
   not a delivered file.
3. Stay in the request's language for user-visible text of the file and reply.

## Verification gate (before saying "done")
- A file card/attachment actually appeared for THIS request, created after
  the request (an older file with a similar name is a failure, not a pass).
- Download the delivered file and compare its content with what was asked,
  character for character where a marker/code is involved. Arabic multi-line
  content must survive intact.
- If the file tool fails or times out: report the honest partial state, what
  is missing, and the one next step. Never paste the content as if the file
  was delivered, and never claim success from the model's reply text alone.
- If the user says "continue" after a stall: continue the same last task.
  Do not resurrect a stale saved plan or an old result (a previous page title,
  a previous file) as the answer; if it does not match the last actual task,
  start fresh on the last task.

## Quality rules
- One deliverable per ask: name it, state its format, and keep the chat reply
  short. Do not attach extra surprise files.
- Secrets, passwords and verification codes never go into created files or
  chat. If a file would contain them, stop and route through the secure
  Wallet/form flow instead.
