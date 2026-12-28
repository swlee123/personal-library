# Personal library

A website that shows what I have been reading as a 3D library room, with a fire going. There is a bookcase each for books, articles, videos, podcasts and GitHub repos. Click a bookcase to walk up to it, swipe sideways for the next one, and click something to open it.

## Run it

```bash
npm install
npm run dev
```

`npm test` runs the tests. `npm run build` checks the data and writes the site to `dist/`.

## Fill the shelves

Everything comes from [`content/library.json`](content/library.json). It holds sample items for now. Remove `"sample": true` once they are replaced, and the "Sample items" label goes away.

- The room has space for 5 racks with 3 shelves each. Racks fill it in order, nearest the fire first. A rack's `kind` is `book`, `article`, `video`, `podcast` or `repo`, and decides what its items look like.
- An item has an `id` (its web address, as in `/#song-exploder`), a `shelf`, a `title`, `by` (author, channel, show or owner), `addedAt`, a `summary`, `points` and `tags`. A `url`, `minutes` and `note` are optional.
- Items that share a tag link to each other.
- Longer books are thicker, going by their `minutes`.
- Plain unlabelled things fill the gaps and give way as items are added.

The site is public, so anything in this file is public too.

## Change the room

The furniture, walls and light are calculated ahead of time by [`scripts/build_room.py`](scripts/build_room.py), using Blender as a Python package. Its first lines say how to run it. Add `--draft` for a quick, grainier result. The things on the shelves don't need this step.

## Deploy

Import the repository in Vercel. It recognises Vite by itself: build command `npm run build`, output folder `dist`. Add the domain under the Vercel project's Settings, Domains.

## Working on it

Conventions are in [AGENTS.md](AGENTS.md), what this version is for in [requirements/library-room.md](requirements/library-room.md), and why it is built this way in [spec](spec/).
