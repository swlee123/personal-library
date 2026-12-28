---
status: draft
date: 2026-12-25
author: sw
---

# 3D library room

## Problem
Things worth remembering get read and then forgotten. A list of links is not something anyone enjoys going back to.

## Desired outcome (working backwards)
A visitor opens the site and stands in a cozy wooden library with a fire burning. They walk up to a shelf, take down a book, article, video, podcast or GitHub repo and read what was learned from it.

## Success criteria
- A first-time visitor opens something without being told how.
- It works on a phone as well as a laptop.
- Adding an item means editing data, not code.

## Requirements
- A wooden room with a fire pit on one wall, and racks with shelves of books.
- Seen as a cutaway from above its open corner, with realistic light and soft shadows.
- Separate categories for books, online articles, videos (YouTube, Bilibili and others), podcasts and GitHub repos, each with its own bookcase and look.
- Clicking a bookcase walks the view to the front of it in one smooth movement, with the whole bookcase in view, and back again. Visitors whose device asks for less motion arrive at once. Clicking something on it opens it.
- A sideways swipe on a trackpad or touch screen moves to the next category. Zooming in shows one shelf up close.
- Each item has a summary, points, an optional note, a link to the original and links to related items.
- Every item is also reachable by keyboard, by search and by its own link.
- Public, on Vercel, with sw's own domain.

## Key questions
- **Who is this for, specifically?** sw first, and anyone sw sends the link to.
- **What's the smallest version that tests the core bet?** This one, with sample items.
- **What has to be true for this to work? What are we assuming?** That notes are short enough to read inside a book, and that five categories with three subjects each are enough for now.
- **What's the biggest risk, and what would make this fail?** Filling the shelves by hand gets dropped. The saving backend from the earlier plan is the answer to that.
- **What are we explicitly choosing not to do?** Saving from a phone, automatic summaries, digests and sign-in all come later.

## Open questions
- Which subjects go on the three shelves of each bookcase?
- Which domain?
- How does private material stay out once the backend fills the shelves?
