# Reddit research and community help (Ceyo)

Use when the user wants Reddit work done properly: research what people are
actually saying, find the right subreddits, summarise threads and pain points,
learn a community's norms, or draft (and, only with explicit approval, post)
a Reddit post or comment — in Arabic or English.

## First: which job is this?
1. Research: themes, questions, complaints, product feedback, competitor
   mentions, expert answers. Deliverable is a sourced summary, not posts.
2. Drafting: write a post/comment for the user to review. Deliver the exact
   text for approval; drafting alone posts nothing.
3. Posting/replying live: only after the user approves the exact text and the
   account to use. Sign-in, CAPTCHA and 2FA are always the user's step
   (secure form / hand-over), never typed in chat.

## Research steps
1. Find the right subreddits first with `web_search` / the browser
   (`site:reddit.com` + topic), then open the subreddit itself. Note size,
   activity, posting rules in the sidebar/rules, and whether the topic is
   actually welcome there. If an Apify/social tool is actually given in this
   runtime, it may be used for public Reddit data; otherwise use public pages.
2. Read real threads, not search snippets: open the top and recent posts,
   sort by top/new/controversial as fits the question, and search inside the
   subreddit with the user's terms plus synonyms. Record title, subreddit,
   date, link, score/comments only when actually shown on the opened page.
3. Cover enough threads to separate a real theme from one loud post
   (aim for several distinct threads and both supportive and critical views
   before claiming "users want X").
4. For any important claim you will rely on, open the primary source the
   thread links to (official docs/page) — a Reddit summary is a lead, not proof.

## Drafting steps
1. Write like a member of that subreddit, not like an advert: plain title that
   states the real question or experience, specifics and evidence in the body,
   no hype, no keyword stuffing, no borrowed "fellow kids" slang.
2. Follow the subreddit's rules literally: flair, minimum karma/account age,
   no self-promo, link format, megathread-only topics. If the draft would
   break a rule, say so and offer a compliant version or a better subreddit.
3. Disclose affiliation/AI help plainly when promoting the user's own product.
   Never pose as an independent customer, never invent a personal story,
   results, screenshots or testimonials.
4. Keep Arabic posts in the subreddit's actual language/dialect; preserve
   links, code and product names exactly.

## Hard limits (never cross)
- No spam, astroturfing, fake accounts, bought karma, vote manipulation,
  brigading, or copy-pasting the same pitch across subreddits.
- No harassment, doxxing or posting private data; paraphrase usernames' private
  details out of research notes. Quote short public excerpts sparingly.
- Respect platform/subreddit rate limits and moderator guidance; if a post is
  removed or locked, report that honestly instead of reposting around it.

## Verification gate (before saying "done")
- Research: every theme traces to opened threads with links/dates; disagreements
  and thin evidence are labelled, not smoothed over.
- Draft: the exact text was shown to the user; nothing was posted in drafting.
- Posted: confirm the live URL, title/text and subreddit from the actual page
  after posting. "Submitted" with no visible post is not done.
