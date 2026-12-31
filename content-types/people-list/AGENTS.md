# People List

## Purpose
A directory, such as the faculty of a department, by last name.
Give someone a department and a group, and they show up by themselves.

## Voice and tone
The heading names the group: "Faculty", "Our team".

## Field guidance

### heading
1 to 4 words.
Use `h2`, or `h3` when the list belongs to a heading above it.
The names get the level below it, so nothing is skipped.
Leave it out only if the page's title already says who is listed.

### departments, groups, topics, tags
IDs of terms that exist.
A department with a group is the usual choice: faculty of Computer Science.
Departments include those below them.

### match
`any` fits most lists.

### section
The ID of a page, for the people below it.

### chosen
IDs of people, only for a selection or an order that rank or role decides, such as a leadership team.
It turns off the choices above.

### style
`boxed` for a team with portraits.
`framed` is the same without boxes.
`list` for a directory with contact details.
`portraits` for the contacts of an office: a round photo with the contact details beside it.
`large` for a few people whom visitors should get to know, such as the students of a scholarship: a big photo with the summary beside it, so turn on `showSummary`.
It shows whole photos, so they should all have the same shape, best a square.
`links` for many names in little space.

### columns
For `boxed` and `framed`, `3` or `4`; `4` for many people.
For `list` and `portraits`, `2` for short entries, such as contacts, and `1` when summaries show or job titles are long.
They never show more than two.
The other styles don't use it.

### showSummary
On for people whom visitors don't know yet, such as students with a scholarship.
Line breaks in a summary show, such as a line for the major and one for the minor.
Off for a directory, where it gets in the way.

### count
As many as fit on one page of the list; 24 to 50 for a directory.

### paging
Keep it on, or those after the last one can't be found.

## People without a photo
Every list shows the same picture for them, `personPhoto` in `site.config.json`.
So leave the photo of a person empty, and never upload a placeholder.

## Anti-patterns
- Don't make a list for one person: link to their page.
- Don't split faculty and staff by hand; use two lists with a group each.
