# Red bot on registration/auth (Dec 17)

Root cause: red package changed AgentOrb default, but the main Ceyo
character's default hex in bot creation was still near-black #0a0605
(passing a hex renders the black body), and the auth orbit still used
color "mono". Welcome tour also used the black ceyo-char.webp.

Fixes:
- AuthAgentOrbit: mono -> ember; Ceyo satellites render ceyo-red.webp.
- botLooks: ceyo defaultHex #0a0605 -> #f64943; saved #0a0605 looks
  normalize to red.
- AgentOrb: hex #0a0605 for ceyo character renders red body, no tint.
  User-picked colours still tint normally.
- WelcomeTour hero image: ceyo-char.webp -> ceyo-char-red.webp.
- Red assets re-included so publish cannot miss them.
- Tests: AuthAgentOrbit + AgentOrb + botLooks, 17/17 passed.

Publish: extract zip on main + Lovable publish, then check /auth
registration screen and bot creation: main bot red on black.
