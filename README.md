# sw's hideout

My website. Anyone can read the landing page and the writings I publish. After signing in I also get my drafts, a projects page and my personal library, a 3D room with a fire going and a bookcase each for books, articles, videos, podcasts and GitHub repos.

## Run it

It needs a Postgres database. Copy `.env.example` to `.env.local` and fill it in, then:

```bash
npm install
npm run setup
npm run dev
```

`npm run setup` makes the tables, and can be run again safely. `npm test` runs the tests and needs no database. On your own computer, pictures are kept in `.images`.

## Use it

- **Write:** New writing opens an empty page. Markdown takes shape as you type, `/` lists what can be added, and pictures can be pasted or dropped in. It saves by itself and stays a draft until you publish it.
- **Manage:** Writings lists your drafts, published and archived pieces. Archiving takes one off the site and keeps it. Publishing it again brings back the same address and date.
- **Bring in a markdown file:** pick the `.md` file and its pictures together. Obsidian's `![[picture.png]]` works.
- **Projects:** only you see them. Make a private link on a project to show that one to someone, and stop it when you like.
- **Library:** it shows sample items, kept in the `library_items` table. There is no page for adding items yet.

This repository is public. Writings, projects, library items and pictures live in the database and the picture store, never in here.

## Change the room

The furniture, walls and light are calculated ahead of time by [`scripts/build_room.py`](scripts/build_room.py), using Blender as a Python package. Its first lines say how to run it. Add `--draft` for a quick, grainier result. The things on the shelves don't need this step.

## Deploy

1. Import the repository in Vercel. It recognises Next.js by itself.
2. In the project's Storage tab, add a Neon database and a Blob store with **private** access. Vercel fills in their settings.
3. On GitHub, under Settings, Developer settings, OAuth Apps, register an app. Its callback address is the site's address followed by `/auth/callback`.
4. In Vercel, add the other settings listed in `.env.example`, then deploy again. Every deploy brings the tables up to date.
5. Add the domain under the Vercel project's Settings, Domains, then change the callback address on GitHub to match.

## Working on it

Conventions are in [AGENTS.md](AGENTS.md), what the site is for in [requirements](requirements/), and why it is built this way in [spec](spec/).
