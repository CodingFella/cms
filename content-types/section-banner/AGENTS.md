# Section Banner

## Purpose
Names the part of the site that a page belongs to, such as "Academic Advising", and links to what is on the page.
Use it on the main page of a small section, and on a long page whose headings visitors want to jump to.
One per page; it always goes at the top.
Use a Hero Banner for a headline on a photo, and the section navigation for links to all pages of a section.

## Voice and tone
Plain and short.
It tells visitors where they are, so it doesn't sell anything.

## Field guidance

### style
"department" for the banner of a department or program; "centered" for any other section.

### kicker
Leave it empty.
A department gets "Department of" by itself if the title is its exact name, such as "Biology", and its term leads to this page.
Programs get nothing, because "Department of Sustainability" would be wrong.
Fill it in only for other words that belong to the name.
Never a slogan, and never a repetition of the title.

### departmentMenu
On for a department or program, and only with the style "department".
The menu is made from the departments and the list of programs, so never list them in `links`.

### title
The name of the section, 1-5 words, without a period.
- Good: "Academic Advising"
- Avoid: "Welcome to Academic Advising!"

If it is the same as the page's title, that title doesn't show again below the banner.
Leave it empty on a page below one whose banner shows on the pages below: the page then gets that banner, with its own links.

### text
One line that says what the section is, up to 12 words.
Leave it empty if it would only repeat the title.

### image
The ID of a photo in the media library.
Never make one up.
It is only a background, darkened by a color, and screen readers skip it.
So it must not show anything that visitors need, such as text.

### socialLinks
Only accounts of this section, never the university's, which are in the footer.
The address must be the full one of the account.

### showBelow
On for the main page of a section, so that all its pages get the same banner.
Off for a single long page.

### links
3-6 links, in the order that their headings have on the page.
Don't list every heading: pick those of the main parts.

#### label
Leave it empty to use the heading's own text, which then also follows when that is changed.
Give one only to shorten a long heading, up to 3 words, and keep its first words so that visitors recognize it: "Reference Guides" for "Advising Reference Guides".
Never "Click here" or "More".

#### url
A heading of this page, as { block, index, count, text }, or a page.
- Never write the address of a heading ("#resources") yourself: it changes with the heading's text.
- For another page, its path (/admission/visit); for another site, the full address, and then the link needs a label.

## Anti-patterns
- Don't use it as a second menu of the site. Links to other pages are the exception here.
- Don't add it to a page with fewer than three headings.
- Don't put a Hero Banner below it with the same title.
