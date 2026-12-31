# Department Header

## Purpose
The top of a department's site, such as Admission: the university's logo, the department's name, and its menu.
It belongs to the layout that all departments share, once, above the page content.

## Where the name and menu come from
Not from this block.
They are on the main page of the department, under "Department details", and all pages below it show them.
Only what is the same for every department is set here.

## Field guidance

### utilityLinks
Two or three links about the whole university, such as "Offices & Services".
Links for one department go in its own `departmentLinks`, which show before these.
On phones they move into the menu, below the department's own.

### searchUrl
The search text is added as `?q=`.

## Department details

### departmentName
What people call the department, without "Office of": "Admission", "Financial Aid".

### departmentLogo
Only for schools and centers with an official logo that includes the university's shield.
It shows in place of the name. Its alternative text is the name: "College of Arts and Sciences".

### departmentMenu
Five to seven items that visitors look for most, in one or two words each.
Pick pages, so that names and URLs stay right by themselves; use a URL for places that aren't in this CMS.
- Good: "Visits & Events", "Undergraduate"
- Avoid: "Click here to visit", "Our Undergraduate Programs and Admission"

### departmentLinks
At most three links beside the logo, before the ones that all departments have.
For what visitors of this department come to do, such as "Make a Gift", in two to four words.
Leave it empty for most departments.

## Anti-patterns
- Don't add the department's main page to its menu; the name links to it.
- Don't pick a page and also a page below it, unless visitors often look for that one.
