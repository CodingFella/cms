# Program

## Purpose
One major or minor, such as Biology.
It shows by itself in every list of programs that fits its departments or section.
A subject that is offered as both a major and a minor is one program.

## Voice and tone
Factual and short, for students who compare programs.
Write "you" for the student, in the present tense.

## Field guidance

### title
The name of the subject: "Studio Art", not "Studio Art Major" or "B.A. in Studio Art".

### hasPage
Off for a program that is explained on a page of its department: its name then leads to `link`.
On only if `body` says enough to be a page.

### parent
The page that lists the programs of its school.

### offeredAs
`both`, `major` or `minor`.
Never guess: take it from the department.

### departments
IDs of the departments that offer it, the main one first.
Use only terms that exist.
Leave it empty for an interdisciplinary program that no department runs.

### link
The page about this program, or that of its department.
Only used without a page of its own.

### image
The ID of a photo in the media library, of students or work in this subject.
Never make one up.

### summary
What students learn, in one to three sentences.
The first sentence must make sense by itself, because lists can show only that one.
Write about this program, not about the department.

### body
Only with a page of its own: requirements, courses and careers, each below its own `h2`.

## Anti-patterns
- Don't make two programs for the major and the minor of one subject.
- Don't make up requirements, degrees or numbers of units.
- Don't repeat "Major" or "Minor" in the description: lists show it beside the name.
