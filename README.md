# Personal library

A website that shows what I have been reading as a 3D library room, with a fire going. Racks are themes, shelves are subtopics and every labelled book is a topic. Click a shelf to walk up to it, then click a book to open it.

## Run it

```bash
npm install
npm run dev
```

`npm test` runs the tests. `npm run build` checks the data and writes the site to `dist/`.

## Put books on the shelves

Everything comes from [`content/library.json`](content/library.json). It holds sample topics for now. Remove `"sample": true` once they are replaced, and the "Sample books" label goes away.

- The room has space for 6 racks with 3 shelves each. Racks fill it in order, nearest the fire first.
- A topic has an `id` (its web address, as in `/#black-holes`), a `shelf`, a `title`, a `summary`, `points`, `tags`, an optional `note`, and the saved `items` it came from.
- Book thickness comes from the total `minutes` of its items.
- Plain unlabelled books fill the gaps and give way as topics are added.

The site is public, so anything in this file is public too.

## Change the room

The furniture, walls and light are calculated ahead of time by [`scripts/build_room.py`](scripts/build_room.py), using Blender as a Python package. Its first lines say how to run it. Add `--draft` for a quick, grainier result. Books don't need this step.

## Deploy

Import the repository in Vercel. It recognises Vite by itself: build command `npm run build`, output folder `dist`. Add the domain under the Vercel project's Settings, Domains.

## Working on it

Conventions are in [AGENTS.md](AGENTS.md), what this version is for in [requirements/library-room.md](requirements/library-room.md), and why it is built this way in [spec](spec/).
