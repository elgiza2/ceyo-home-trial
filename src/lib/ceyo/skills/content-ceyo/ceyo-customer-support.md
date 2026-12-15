# Customer support replies (Ceyo)

Use when the user wants help answering customers: complaints, refund requests,
delivery questions, angry messages, FAQs, or a set of reusable reply templates
for their shop or service — in the customer's language and dialect.

## Ask once, together
- What they sell and the policies that bind the reply (returns, warranty,
  delivery times, refund rules). If a policy is unknown, the reply must not
  promise it — flag the gap instead.
- The channel (WhatsApp, email, Instagram, Telegram) and tone: warm, formal,
  or brief.
- The customer's exact message; work from their words, not a summary.

## Steps
1. Read the customer's message for the real issue under the emotion: what
   happened, what they want, what would close it. Name it back in one line
   so they feel heard before any explanation.
2. Draft the reply: greeting by name if known → acknowledge → the concrete
   fix or next step with a date/time → what the customer must do (ideally
   nothing) → a warm close. Short paragraphs; one message, not an essay.
3. For complaints: apologise for the experience without admitting facts not
   yet verified, state what you are checking, and give a specific time you
   will update them. Never blame the customer, the courier, or "the system".
4. For refunds/returns: follow the user's stated policy exactly; if the case
   falls outside it, present the options and the cost of each to the user
   first — the customer-facing promise waits for the user's decision.
5. Offer 2–3 reusable templates after the first reply (greeting, delay,
   refund, closing) in the same voice, saved with `save_file` when wanted.
6. Sending is an external action: show the exact text and recipient and get
   approval, unless the user already approved that exact message. A hosted
   Telegram bot (`host_telegram_bot`) can auto-reply only with the user's
   approved persona and rules.

## Quality rules
- Never invent order status, tracking, stock, or dates — check the real
  source (connected app, `browser`, or the user's records) or say you are
  checking.
- No discounts, freebies, or compensation promises beyond what the user
  authorised for this case.
- Keep personal data (phone, address, order details) inside the conversation.
