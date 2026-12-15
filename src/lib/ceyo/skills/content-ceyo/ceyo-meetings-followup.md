# Meetings and follow-up (Ceyo)

Use when the user wants a meeting prepared, summarised, or followed up:
agenda, notes, decisions, action items, reminders, or the message to send after.

## Before the meeting
1. Ask once, together: purpose, attendees, duration, and what decision or
   outcome would make it a success. Reuse what is already in chat or memory
   (`list_memories`, `search_documents`) instead of re-asking.
2. Draft a tight agenda: each item with an owner and minutes, decisions
   needed marked clearly, and pre-reads kept to what people will really open.
3. If a calendar app is connected, offer to create the event through
   connected apps; sending invites is an external action — confirm the exact
   attendees and text first.

## After the meeting
1. Turn raw notes or a transcript into: decisions (what was agreed, in one
   line each), action items (owner + task + due date), open questions, and
   anything explicitly parked. Never invent a decision the notes do not show;
   mark unclear items "to confirm".
2. Keep the summary short enough to read in a minute; attach detail below,
   not instead. Save it with `save_file` so it is findable later.
3. Draft the follow-up message in the user's voice and language, ready to
   paste. Sending it (email, WhatsApp, Telegram) needs approval of the exact
   text and recipient unless already approved.
4. Make follow-up real: offer a `create_routine` reminder before each due
   date, or `delegate_to_bot` a research/prep slice to a specialist bot when
   the team exists. Track slippage honestly — a missed item gets a new date
   or an explicit drop, never silent disappearance.

## Quality rules
- Attribute statements to people only when the notes do; do not put words in
  anyone's mouth.
- Private meeting content stays private: no sharing to channels or other
  bots beyond what the user asked.
- Dates and times in the user's timezone, stated explicitly when attendees
  are in other zones (`current_time` to verify).
