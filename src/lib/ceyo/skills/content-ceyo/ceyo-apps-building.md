# Building apps (Ceyo)

Use when the user wants an interactive app built: an in-chat widget/mini-app,
a small web app/tool, a Telegram mini-app style experience, or a prototype
they can open and use — not just a static page (see the websites playbook).

## Steps
1. Fit the request to the existing machinery first: if a published widget or
   an existing app already covers it, configure/populate that (its data
   actions, store and settings) instead of rebuilding from scratch. Only build
   custom when the behaviour truly needs source changes.
2. Pin the essentials only if missing and decisive: where it runs (in-chat,
   web link, Telegram), who uses it, and the one core interaction. Otherwise
   build a sensible first version and iterate from the preview.
3. Build in the workspace with `file_editor` / `run_code`: real state in the
   app's store (not hard-coded demo data presented as real), sensible
   empty/loading/error states, and touch-friendly controls. No fake users,
   fake money, or placeholder data passed off as live.
4. Test like a user: run the project build/typecheck gates that apply, then
   open the preview yourself at phone size (~390px) and desktop. Check the
   core flow end-to-end (open, use the main control, see the result change),
   no horizontal overflow, no dead buttons.

## Delivery
- Show the preview and say plainly what works, what is demo data, and what is
  not wired yet. A screenshot of your own build is evidence; a description
  alone is not.
- Publishing/deploying the app anywhere external, connecting real accounts,
  or making it public needs the user's explicit approval for that step.
  Handing over a local preview or `export_project_zip` needs none.
- If the user asks for changes on the preview, edit the existing app in place
  (same app, same data) rather than creating a duplicate copy.

## Quality rules
- Keep the user's existing design language and deliberately small buttons/
  controls as they are unless they ask to change them; fix function first.
- Never collect passwords, payment details or identity data inside the app
  or chat; route those through the secure Wallet/form flow.
