# Cards

## Purpose
A grid of cards that send visitors to other pages, each with a heading and a short text. Use it on pages that are mostly a way to somewhere else.

## Voice and tone
Headings name the destination. Texts say what the visitor can do there.

## Field guidance

### items
Two to six cards of the same kind. Give all of them a photo, or none.

#### heading
The name of the page it leads to, 1-4 words. Use `h2`, or `h3` when the cards belong to a heading above them.

#### url
A path (/about) for pages of this site, the full address for others.

#### image
The ID of an image in the media library. Never make one up.

#### text
One sentence, under 20 words.
A card that stands for a group of pages, such as a school with its programs, can list links to them after it.
Name each list with an `h3` when there are several, and only in cards whose own heading is an `h2`.

### columns
`3` for short cards, `2` for cards with photos.
In boxes, a sidebar beside them leaves room for only two.
`4` for short lists of links with a heading, on a page without a sidebar.
`1` for cards with longer texts, or in a narrow column. Not with photos: each would fill the whole width.

### style
`boxed` for cards that stand by themselves.
`framed` has no box, for cards that read on from the text above them; their photos get a thin white frame.
`beside` puts each photo beside its text, for a few cards with longer texts. Use `1` per row, or `2` for short ones.
`round` is the same with a small round photo, for cards about people.
`tile` shows only a photo and the heading on a colored bar. Give every tile a photo and a url, and leave `text` empty: it isn't shown. Use it with `3` per row for two to four places to go.
Use one style for all the cards on a page.

### photoShape
`square` when the photos are portraits, because a wide photo cuts off faces.
`wide` for everything else.

### photoSize
For `beside` only.
`large` when the photos matter as much as the text, `small` for everything else.

## Anti-patterns
- Don't use cards for links that need no explanation. Use buttons.
- Don't repeat the heading in the text.
