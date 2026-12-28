---
status: superseded by 0002 (room modelling), 0003 (topics and racks) and 0004 (static site, data file)
date: 2026-12-25
deciders: sw
---

# A static 3D site that reads its books from one data file

## Context
The first version is a public website on Vercel, chosen by sw. The earlier plan has an AWS backend that saves, summarises and tags items. That backend does not exist yet and should be able to fill the shelves later.

## Decision
- A static site built with Vite and React. The room is drawn with three.js through React Three Fiber, entirely in code (replaced by [0002](0002-precalculated-light.md)).
- All content sits in `content/library.json`, checked before every build. A topic groups saved items, which matches the items the backend plan produces.
- An open book is an ordinary web page over the room, so its text can be selected, zoomed and read aloud by a screen reader.
- The part of the address after `#` is the only navigation state, so Back works and every book has a link.

## Alternatives considered
- **AWS hosting**, the default in our conventions: sw asked for Vercel. The backend can still be on AWS.
- **Next.js:** nothing here needs a server yet.
- **A room modelled in Blender:** richer detail, but a large download, and shelves could not grow with the data.
- **Text drawn inside the 3D scene:** hard to read on phones and closed to screen readers.

## Consequences
- New topics appear after a new build. Once a backend writes the file, it also has to trigger one.
- The room has a fixed 6 racks with 3 shelves each. More needs a layout change.
- Everything in the data file is public, so private items must be left out before it is written.

## References
- [How it fits together](../docs/diagrams/library-room.md)
- [Requirements](../requirements/library-room.md)
