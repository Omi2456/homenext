# HomeNext Household Continuity Hub

## Purpose
Add a lightweight customer-side continuity layer around the existing HomeNext assessment flow. The existing Anchor, Path A/Path B, safety, decision, explanation, service brief and My Home assessment experiences remain intact.

## Customer-facing additions
- A home-screen continuity hub with a clear primary prompt: "What would you like to take care of?"
- Three simple choices: add a household task, organise pending tasks, or confirm everything is fine for now.
- A four-stage 90-day journey visual (settle in, discover, organise, take action) that uses the existing elapsed-day context when it is known. Unknown dates do not receive an invented day count.
- Quick visibility into open and due-to-revisit tasks.
- A short task composer with category, optional note and a 7/15/30-day or later revisit preference.
- Existing My Home remains the source of truth for status changes, revisit dates, deletion and clearing local items.
- One-tap copyable, provider-neutral service brief for a saved task, plus an optional link to the Urban Company homepage for independent service exploration. It is a summary only; the link is not category-specific and HomeNext does not diagnose, quote, check availability or book.
- "Everything is fine" is a valid outcome and does not create a task or service suggestion.

## Reminder and data limitations
- Revisit dates are stored in browser localStorage and are surfaced when the customer returns to HomeNext.
- These are in-app revisit prompts, not background jobs, push notifications, SMS or email reminders.
- Household tasks remain on the current browser/device. No server-side customer profile or cross-device sync is implemented.
- Task and event counts are local prototype indicators, not verified business outcome data.

## Problem-statement connection
The feature targets customer-side friction between a completed service and a possible next service: forgetting other household needs, postponing them, and having to reconstruct the details before exploring a provider. It supports discovery, continuity and service preparation without manufacturing demand or changing prices, discounts, memberships or supply.

## Manual QA checklist
- Add a task with each reminder option; confirm it appears in My Home.
- Confirm open/due counts update after adding or changing a revisit date.
- Change a task status to in progress and resolved; confirm the home card refreshes when revisiting the page.
- Copy a service brief and inspect that it contains only customer-entered task details and a clear non-booking disclaimer.
- Select "Everything is fine"; confirm no task is created and no service CTA is shown.
- Test with unknown/omitted previous-service date; confirm no elapsed-day number is invented.
- Test desktop and narrow mobile layouts.
- Clear My Home and confirm the continuity hub returns to its empty state.
