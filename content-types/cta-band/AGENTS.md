# Call to Action

## Purpose
A full-width band that drives a single action — sign up, buy, contact, download. Usually placed near the bottom of a page (or between major sections) to convert attention into a click. One clear ask per band.

## Voice and tone
Direct and motivating. The headline names the benefit or the next step; the button names the action. No hedging, no second ask.

## Field guidance

### headline
3–8 words. State the value or the invitation.
- Good: "Start building for free", "Ready to hit the trail?"
- Avoid: "Learn more about what we offer."

### subhead
Optional. One short line that removes a hesitation — price, time, or reassurance.
- Good: "No credit card required. Cancel anytime."
- Avoid: Repeating the headline or adding a second call to action.

### buttonText
2–4 words, verb-first. This is the action.
- Good: "Get started", "Book a demo", "Shop now"
- Avoid: "Click here", "Submit", "More"

### buttonUrl
Relative path preferred (/signup, /contact). Absolute URL for external destinations only. Leave both button fields empty together if the band is informational — the driver computes `hasButton` from text and URL, so a half-filled button never renders.

### background
- `brand` (default) — highest emphasis; use for the primary conversion point.
- `dark` — strong contrast without brand color.
- `light` — quieter; use when the band sits among other bold sections.

## Anti-patterns
- Don't put two competing actions in one band — split them or pick the primary one.
- Don't use a CTA band for body content; it's a prompt, not a paragraph (use rich-text-section).
- Don't fill buttonText without buttonUrl (or vice versa) — the button is hidden unless both are set.
