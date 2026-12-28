# Content types

A content type says what a page, layout or block is made of: its fields, its HTML and its AI guide.
Admins and developers find them under "Content types" in the sidebar.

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

## Putting it on the live site

1. Commit the changed files in `content-types/`.
2. Push and deploy.

Only the type travels this way.
Pages and their content live in each site's own database, so what you write on localhost stays there.
Once the type is deployed, add the block to pages on the live site.

## Things to know

- **A block has to be allowed somewhere before editors can add it.**
  Choose the places under "Used in" on the Settings tab.
- **A new block has no styling.**
  Its HTML has class names, and you write the CSS for them in `assets/css/`.
- **Some things are fixed once saved:** a type's name, and a field's key and type.
  Existing content depends on them.
- **Removing a field keeps what was written in it.**
  Editors stop seeing the field, but the values stay in the database.
- **Deleting or renaming a type, and editing `driver.js`,** are done in the code.
