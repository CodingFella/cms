# Spotlight

## Purpose
Draws attention to one story or person, with a photo beside a short text.
It goes across the full width, so use one where a page should pause, such as at the end of a section.

## Voice and tone
Like the opening of a story: who it is about, and what makes it worth reading.

## Field guidance

### heading
The name of the person or the title of the story, under 10 words.
Use `h2`, or `h3` when the block belongs to a heading above it.

### text
One to three sentences, under 50 words.
For a person, it can start with a line in bold that says what the story is about.

### image
The ID of an image in the media library.
Never make one up.
The subject should be near the middle, because the edges can be cut off.
Pick a photo without text in it.

### url
Where to read more, if there is such a page.
A path (/about) for pages of this site, the full address for others.
Leave it empty if the text says it all.

### buttonLabel
Without it the heading is the link, which is enough for a story with a clear title.
Add one when the heading doesn't say what the link leads to, such as a person's name.
It makes sense by itself: "Read Maya's story", not "Read more".

### photoPosition
`right` (default) or `left`.
Don't refer to it in the text ("the photo on the right").

### color
- `white` (default) - on a page or band with a background color, where it stands out.
- `brand` - stands out anywhere, so use it at most once on a page.
  Don't put it on a band in the brand color.

## Anti-patterns
- Don't use several in a row. Use `split-display` or `cards`.
- Don't use it to ask visitors to apply, give or sign up. Use `cta-band`.
