# Content types

A content type says what a page, layout or block is made of: its fields, its HTML and its AI guide.
Admins and developers find them under "Content types" in the sidebar.

## The files of a content type

Each type is a folder in `content-types/`, such as `content-types/stats/` for "Big Numbers".
Four files are always in it:

- **`schema.json` - what editors can fill in.**
  It lists the fields, with their labels, limits and which ones are required.
  The editor builds its form from this file, and the server checks what is saved against it.
  It also holds the type's name and description.
- **`driver.js` - what happens between the fields and the page.**
  A small function that gets what editors wrote and returns what the template shows.
  Most of the time it passes everything on unchanged.
  It is the place for what a template can't do, such as leaving out half-filled items or looking up the latest stories.
- **`template.hbs` - what visitors see.**
  The HTML of the type, with a placeholder for each value, such as `{{number}}`.
  Its Tailwind classes set the look.
- **`AGENTS.md` - how AI should write the content.**
  Instructions in plain language: what the type is for, how long the texts should be and what to avoid.
  Visitors never see it, and it changes nothing on the page.
  The editor can't write content with AI yet; for now, it is for AI agents that work in the project.

When someone opens a page, the first three work in this order:

1. The **schema** has already decided what could be saved.
2. The **driver** gets the saved values and prepares them.
3. The **template** turns the result into HTML.

Take "Big Numbers".
Its schema asks for one to three numbers, each with a line that says what it counts.
Its driver leaves out a number without that line.
Its template prints the rest as a list in large type.
Its AI guide says to keep each number short and never to make one up.

In the editor, the tabs "Fields" and "Settings" change `schema.json`, "Template" changes `template.hbs` and "AI guide" changes `AGENTS.md`.
`driver.js` has no tab, because it is code that runs on the server: a new type gets one that passes everything on, and developers change it in the code.

Some types also have a fifth file, `component.js`.
It runs in the visitor's browser, for what HTML and CSS can't do, such as the buttons of a slideshow.

## Why can't I edit content types here?

Content types are files in the project, in the `content-types/` folder.
You can only change them in the editor on your own computer, where the changes can be reviewed and committed.
Everywhere else, the editor shows them as read-only.

## Changing a content type

1. In the `server/` folder, run `npm run dev`.
   This is the command that turns editing on.
2. In the `editor/` folder, run `npm run dev`, then open the address it prints.
3. Pick a type under "Content types", or press the plus button to create a block.
4. Press Save.
   The files are written and the change shows up on localhost right away, without a restart.

If the change affects content you already have, you are asked to confirm it first.
The numbers in that message only count content on your computer.

## Limits of a list

"Minimum items" and "Maximum items" say how many items a list takes.
Editors see them beside its label, such as "Minimum 1. Maximum 3.", with a count like "2 of 3" below the list.
Leave the maximum empty if there is no reason for one; then no limits show, unless the list needs more than one item.

## Previewing a block

Press Preview to see the block beside its fields, at the size of a desktop, tablet or phone.
It shows your changes before you save them, also those in the template.

The form under "What editors will see" is filled with sample content, made from the names of the fields.
Type in it to see how the block copes with other content, such as a long heading.
Nothing in this form is saved.
"Reset" empties it, which is how editors find a new block; open the type again to get the samples back.

If the name of a field makes a poor sample, developers can give it a `sample` in `schema.json`, such as `"sample": "100"` for a number in large type.
For a list, `sample` has one object for each item, with only the fields that need one.

Videos show as a still image there, those from Vimeo as a dark box.
Pages and layouts have a preview of their own, on the page itself.

## Putting it on the live site

1. Commit the changed files in `content-types/`.
2. Push and deploy.

Only the type travels this way.
Pages and their content live in each site's own database, so what you write on localhost stays there.
Once the type is deployed, add the block to pages on the live site.

## Things to know

- **A block has to be allowed somewhere before editors can add it.**
  Choose the places under "Used in" on the Settings tab.
- **Style a block with Tailwind classes in its template**, such as `class="p-5 text-heading"`.
  They work as soon as you save.
  Use the names in `assets/css/theme.css` for colors and headings, so that the block fits the site's look.
- **Use the ready-made parts where they fit:** `btn` for a button (`btn btn-secondary` for an outlined one) and `card` for a box.
  Classes you add beside them win, as in `class="btn mt-4"`.
- **Any block can have an accordion:** `{{> shared/accordion items=questions}}`, for a list with a `heading` and a `body` in each item, which is rich text or text and blocks.
  Add `allowMultipleOpen=true` to let visitors open several at once.
- **Any block can have a button:** `{{> shared/button label=buttonText url=buttonUrl}}`, or `{{> shared/button-list items=buttons}}` for several. Half-filled buttons are left out.
- **Write class names out in full.**
  `grid-cols-{{columns}}` does nothing, because Tailwind can't see which classes it stands for.
  Print the choice as `data-columns="{{columns}}"` instead, and use `data-[columns=3]:grid-cols-3`.
- **Some things are fixed once saved:** a type's name, and a field's key and type.
  Existing content depends on them.
- **Removing a field keeps what was written in it.**
  Editors stop seeing the field, but the values stay in the database.
- **Deleting or renaming a type, and editing `driver.js`,** are done in the code.
