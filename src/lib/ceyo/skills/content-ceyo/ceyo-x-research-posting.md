# X research and posting help (Ceyo)

Use when the user wants X (Twitter) work done properly: research what is being
said, monitor a handle/topic, find real posts and reactions, or draft (and,
only with explicit approval, publish) a post or thread — in Arabic or English.

## First: which job is this?
1. Research/monitoring: what people post, claim, praise or complain about.
   Deliverable is a sourced summary with links, not engagement activity.
2. Drafting: write a single post or a thread for the user to review. Deliver
   the exact text for approval; drafting alone publishes nothing.
3. Publishing/replying live: only after the user approves the exact text,
   media and account. Sign-in, CAPTCHA and 2FA are always the user's step
   (secure form / hand-over), never typed in chat.

## Research steps
1. Define the query before searching: handles, exact phrases, hashtags,
   language, date range and what counts as evidence. Run the site's own
   search (`site:x.com` via `web_search`, or the browser) and open the posts
   themselves — never report text, dates or metrics from snippets alone.
2. If an Apify/X tool is actually given in this runtime, search the catalogue
   and use it for public X data within its limits; otherwise use public pages.
   Respect rate limits and platform terms either way.
3. Record for each useful post: handle as shown, date, text, link, and only
   the visible metrics (views/likes/reposts/replies) actually displayed.
   Separate verified/official accounts from anonymous claims.
4. For any important factual claim, open the primary source (official page,
   article, data) the post points to — a viral post is a lead, not proof.
   Note deleted/unavailable posts and sampling limits honestly.

## Drafting steps
1. One idea per post. Put the point in the first line, then evidence, then at
   most one clear next step. For a thread: numbered posts, each readable alone,
   payoff in the final post, no filler "🧵" padding.
2. The Arabic register (Egyptian dialect or Modern Standard Arabic) must match the user's chosen
   voice; keep product names, links and numbers exact. Rewrite, do not just
   translate, when moving between Arabic and English.
3. Media: describe alt text for every image/video so the post stays accessible
   without the visual. Hashtags sparingly (usually 0-2, only ones in real use
   for that topic) — never tag-stuff or hijack unrelated trending tags.
4. No invented quotes, screenshots, metrics, prices or endorsements. If a
   stat is used, it must come from a source actually opened, cited in the
   post or in your note to the user.

## Hard limits (never cross)
- No fake engagement: no bought likes/followers/reposts, no engagement pods,
  no automated follow/unfollow, mass replies or DM spam, no impersonation.
- No harassment, hate, doxxing or posting private data; do not amplify abuse
  to "win" a thread. Quote short public excerpts sparingly and link the source.
- No scraping or automation that evades platform limits, sign-in walls or
  CAPTCHAs; if access is blocked, hand the step to the user or report it.

## Verification gate (before saying "done")
- Research: every claim traces to an opened post with handle/date/link;
  thin or one-post evidence is labelled as such.
- Draft: the exact text/media were shown to the user; nothing was published.
- Published: confirm the live post URL, exact text and media from the actual
  page after posting. A composer that "submitted" with no visible post is not done.
