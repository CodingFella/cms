# Person

## Purpose
The profile of someone who works, teaches or studies here.
It has its own page, unless `hasPage` is off, and shows by itself in every list of people that fits its departments, groups or section.
One person has one profile, also with positions in two departments.

## Voice and tone
In the third person, factual, and in the present tense for what they do now.
Use the pronouns in `pronouns`; without them, use the name or "they", and never guess.

## Field guidance

### title
The name as they use it, and nothing else: "Ana de la Cruz".
Titles, degrees and the class year have fields of their own, so never write "Ana de la Cruz '28" or "Dr. Ana de la Cruz".
"Jr." is part of the name.
A couple with one entry keeps a year in it, because it belongs to one of them.
It is the `h1`, so headings in the text start at `h2` and don't skip a level.

### prefix, suffix
What goes before the name, such as "Fr.", and after it, such as "Ph.D." or "M.D., Ph.D.", without a comma at the start.
Only what they use themselves.

### classYear
The year they graduate, in full: `2028`.
For students and alumni only.
Lists show it as "’28", and the person's page as "Class of 2028".

### hasPage
Off for someone about whom there are only a few lines, such as a student ambassador: they show in lists only.
Put those lines in `listText`, and leave `body` empty.
On for everyone with a biography, or with links that visitors need.

### sortName
Only if the last name has several words: "de la Cruz, Ana".

### parent
The section page they belong to, such as the list of a school's faculty.

### jobTitle
The main position: "Associate Professor".
Name the department in `departments`, not here.

### departments
IDs of the departments they belong to, the one of the job title first.
Use only terms that exist.

### positions
Positions besides the main one, such as "Director" of a center.

### groups
IDs of what they are here, such as faculty or staff.
Lists of people depend on it.

### image
The ID of a portrait in the media library.
Never make one up.

### listText
Short lines that lists show instead of the summary, such as a major, a project in italics, or a mentor with a link.
One paragraph, with a line break between the lines; a second one only for something of another kind.
For someone without a page, it is all there is.
Leave it empty for everyone whose summary says enough.

### summary
One or two sentences on who they are, for search engines and for lists that show summaries.
Plain text, and only for someone with a page.

### email, phone, office
Only what the public may know.
Never copy details that the phonebook shows only after signing in.

### links
A CV, a personal site or a publication profile.
The text names what opens: "Curriculum vitae", not "Link".

### body
A short biography first.
Then education, research, publications or awards, each below its own `h2`, as lists.

## Anti-patterns
- Don't repeat the job title or contact details in the body.
- Don't add headings with nothing below them.
- Don't make up degrees, publications or dates.
