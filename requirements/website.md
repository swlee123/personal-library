---
status: draft
date: 2026-12-28
author: sw
---

# Personal website with a private side

## Problem
sw wants one place on their own domain to document and write about practically everything, next to a library and a list of projects that are not for everyone.

## Desired outcome (working backwards)
A visitor opens the site and finds one sentence about sw and a plain list of writings. sw signs in, writes a post as easily as in Obsidian, publishes it, and finds the library and projects waiting. When someone asks about a project, sw sends them a link to that one.

## Success criteria
- A post goes from an empty page to published without touching code or seeing raw markdown.
- An existing markdown file with pictures arrives intact.
- Nobody but sw can open the library, projects, drafts or their pictures, even by guessing an address.
- It runs at no monthly cost at a personal blog's size.

## Requirements
- A simple landing page: one sentence with a drop-down of subjects in it, and a plain list of published writings below, newest first. Picking a subject filters the list. A writing's subject is optional.
- One writing page where markdown takes shape as it is typed. It saves by itself. Pictures are pasted, dropped or picked.
- One page lists every writing, to add, edit, publish or archive it. An archived writing is off the site but kept, and can be published again.
- Markdown files can be brought in, together with their pictures.
- Writings, projects and pictures are kept in a simple database and picture store.
- The library and the projects page are private. Projects are cards with a status.
- A project can be shown to someone with its own link, which sw can stop.
- A simple sign-in page that only lets sw in.

## Key questions
- **Who is this for, specifically?** sw as the only writer, and anyone as a reader.
- **What's the smallest version that tests the core bet?** This one.
- **What has to be true for this to work? What are we assuming?** That sw has a GitHub account and is the only person who ever signs in.
- **What's the biggest risk, and what would make this fail?** Private material leaking through a page that forgot to check. The checks therefore sit where the data is read.
- **What are we explicitly choosing not to do?** Comments, tags, search, several writers, and a page for adding library items.

## Open questions
- Which domain?
- How does sw add items to the library?
