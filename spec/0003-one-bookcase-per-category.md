---
status: accepted
date: 2026-12-25
deciders: sw
---

# One bookcase per category

## Context
sw wants books, online articles, videos (YouTube, Bilibili and others), podcasts and GitHub repos as separate categories. The first version had a rack per theme, and a book stood for a topic that grouped several saved items.

## Decision
- Each rack is one category. Its three shelves are subjects: science, technology and culture for now.
- Each thing on a shelf is one saved item with its own link, no longer a topic made of several items.
- The category decides what an item looks like: bound books, magazines, video boxes, record sleeves and ring binders. Magazines and sleeves face forward, because their covers tell them apart.
- Items that share a tag point to each other on their pages, so a subject can still be followed across categories.
- The room has five racks. A sideboard with a record player stands where the sixth was.

## Alternatives considered
- **Categories as shelves inside theme racks:** keeps subjects together, but the categories disappear from across the room.
- **Book shapes for everything, coloured by category:** simpler, but a video looks like a book.

## Consequences
- A sixth category needs the sideboard's place back, and the light calculated again.
- The planned backend has to choose one category for each saved item.

## References
- [Requirements](../requirements/library-room.md)
