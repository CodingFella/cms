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

### classYear
A year such as `2028`, for the people of that class only.

### chosen
IDs of people, only for a selection or an order that rank or role decides, such as a leadership team.
It turns off the choices above.

### style
`boxed` for a team with portraits.
`framed` is the same without boxes.
`beside` for a directory: the photo is beside the text, which leaves room for contact details.
`round` for the contacts of an office: the same with a small round photo.
`links` for many names in little space.

### columns
For `boxed` and `framed`, `3` or `4`; `4` for many people.
For `beside` and `round`, `2` for short entries, such as contacts, and `1` when summaries show or job titles are long.
They never show more than two.
For `links`, `4`.

### photoSize
For `beside` only.
`large` for a few people whom visitors should get to know, such as the students of a scholarship.
Use it with `1` column, and add `text` to `show`.
`small` for everyone else.

### show
What the list says about each person, if they have it.
- `nameDetails`: titles and degrees around the name, such as "Fr." and "Ph.D."
- `classYear`: "’28" after the name, for students and alumni.
- `jobTitle` and `department`: for staff. The department is left out on its own pages.
- `email`, `phone`, `office`: for a directory or the contacts of an office, best with the photo beside the text.
- `text`: each person's `listText`, or else their summary. For people whom visitors don't know yet, such as students with a scholarship; in a directory it gets in the way.

The style `links` only uses `nameDetails` and `classYear`.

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
