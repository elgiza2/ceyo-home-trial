# Ceyo 3 chosen characters (2026-12-17)

Main black Ceyo + lavender fluffy + aurora full blue gradient, each one shape
only, looping fast blink (2.2s), added alongside the existing classic shapes.

- Bot picker: shapes cloud/heart/ghost/bolt (existing, cloud = first) + ceyo/lavender/aurora selectable per bot (botLooks + HubParts BotAvatar -> AgentOrb character). Unstored bots keep original-four assignment; primary bot unchanged.
- Thinking/tool state: character eyes look side to side + tilt (HubChat working avatar, People stack, calls via BotAvatar).
- Landing: buildLanding orb() tags data-ch by colour; ceyo-landing.html renders the 3 characters everywhere .o was used (hero crew incl. thinking, chat, triptych, story, FAQ, CTA).
- Registration/auth: AuthAgentOrbit cycles ceyo/lavender/aurora/classic.
- Colour mapping where no per-bot look: aurora/ocean->aurora, rose->lavender, mono/ember/mint/sun->ceyo.
- Assets: public/brand/characters/{ceyo,eye-left,eye-right,lavender}.webp (aurora is CSS gradient).

Publish: unzip over repo root (elgiza2/cosmic-momentum-compass main), delete zip, commit, Lovable Publish, verify signed-in bot picker + thinking, landing hero, /auth orbit.
