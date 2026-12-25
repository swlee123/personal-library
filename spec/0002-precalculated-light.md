---
status: proposed
date: 2026-12-25
deciders: sw
---

# Model the room and calculate its light ahead of time

## Context
sw asked for a cutaway view of the room from above, like a reference picture of a rendered interior, with more realistic light and shadows. That look comes from light bouncing between surfaces and from large, soft light sources. Browsers can't calculate that live on a phone.

## Decision
- `scripts/build_room.py` models the fixed parts of the room and calculates daylight and firelight with Blender's Cycles. It writes a model and light images to `src/assets/room`, which are committed.
- Daylight and firelight are separate images, so the fire can flicker.
- Books, name plates and signs still come from `content/library.json`. They are lit from a small extra image that holds the light at the front of each shelf.
- `src/scene/room.json` holds the measurements that the script and the site share.

## Alternatives considered
- **Live lights and shadows**, as in the first version: no bounced light, and hard to run well on phones.
- **A finished picture as background:** as realistic, but the room could not be turned or walked into.

## Consequences
- The site draws no live lights, so it is lighter to run than before. The room's files are a few megabytes to download.
- Changing the furniture, walls or light means running the script again. Changing books does not.
- Books don't cast their own exact shadows. Typical books were used when the light was calculated.

## References
- [How it fits together](../docs/diagrams/library-room.md)
