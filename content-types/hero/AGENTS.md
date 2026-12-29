# Hero Banner

## Purpose
A prominent banner placed at the top of a page. One per page, as its first block. Sets the tone for everything below it.

## Voice and tone
Bold, concise, action-oriented. Headline should be 3–8 words. Subhead adds one supporting detail — not a paragraph.

## Field guidance

### headline
3–8 words. Lead with a verb or benefit. No periods.
- Good: "Built for the trail ahead"
- Good: "Your team, one shared workspace"
- Avoid: "Welcome to our website."
- Avoid: "Discover the amazing new features we've built for you"

### image
The ID of a wide photo in the media library, shown behind the headline. Never make one up; leave it empty if none fits.
- Pick one whose lower left is calm, because the headline sits there.

### photoFocus
Which part of a tall photo stays in view: `top`, `center` or `bottom`. Pick the one with the people's faces.

### caption
One sentence about the photo, shown in its corner. Leave it empty without a photo.

### subhead
One sentence. Expands on the headline with a specific detail.
- Good: "22L of organized space for day hikes and overnight trips."
- Avoid: Repeating the headline in longer form.

### buttonText
2–4 words. Start with a verb.
- Good: "Shop packs", "Start free trial", "See pricing"
- Avoid: "Click here", "Learn more", "Submit"

### buttonUrl
Relative path preferred (/products, /pricing). Absolute URL for external links only.

## Anti-patterns
- Don't use hero blocks for body content. If the text is more than two lines, it belongs in a different block.
- Don't leave buttonText filled but buttonUrl empty (or vice versa). The driver computes hasButton from both.