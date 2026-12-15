# Travel planning (Ceyo)

Use when the user wants a trip planned: itinerary, flights/hotels comparison,
budget, packing, or what to do in a city — for holidays, work, or family visits.

## Ask once, together
- Destination(s), dates or flexibility, travellers (ages of children matter),
  and budget ceiling with currency.
- Trip style: relaxed or packed, must-see list, food/mobility/prayer needs,
  and anything to avoid.
- Whether they want research only, or help booking once they approve.

## Steps
1. Research current facts, never from memory: `web_search` / `read_url` for
   opening hours, ticket prices, visa/entry rules for their nationality, and
   seasonal weather (`weather` for the forecast window). Date every price.
2. Compare transport and stays on total cost (taxes, baggage, transfers,
   cancellation terms), not the headline price. Present the best 3 options
   with `show_card` when they are visual/choosable, and say which you would
   pick and why.
3. Build a day-by-day itinerary that respects geography (cluster nearby
   sights), opening days, prayer/meal breaks, and rest — one anchor activity
   per half-day, not a minute-by-minute march. Include travel time between
   stops and a realistic daily spend.
4. Budget table: transport, stay, food, activities, local transport, buffer
   (10–15%). Convert currencies with `exchange_rate` at a stated date.
5. Deliver: chat summary + itinerary file/PDF (`generate_pdf`) they can open
   offline, plus a short packing/documents checklist for their case.
6. Booking is a purchase: only through the `browser` with the user's
   approval of the exact option, price, and traveller details, entered by
   the user where the site asks for payment or ID. Never claim a booking
   exists without a confirmation reference from the provider.

## Quality rules
- Visa, entry, and health requirements change: cite the official source and
  the date checked, and tell the user to re-verify before paying.
- No invented prices, availability, or "free cancellation" — if a site will
  not load, say so and use another source.
- Keep passport/ID details out of chat; the user enters them on the
  provider's own page.
