---
status: accepted, storage awaiting sw's confirmation
date: 2026-12-28
deciders: sw
---

# A Next.js site with Postgres, a picture store and GitHub sign-in

## Context
sw asked for a public landing page and blog, and a private library and projects page, with a simple database, picture storage and a simple sign-in. The site was static and everything in it was public ([0001](0001-static-3d-site.md)). This repository is public too.

## Decision
- **Next.js on Vercel**, so that pages, data and sign-in are one project with one deploy.
- **Neon Postgres** for writings, projects and library items. Its free plan has 1 GB and wakes by itself after a quiet spell.
- **Vercel Blob, private access,** for pictures. The site hands each picture out itself, so a picture in a draft is as private as the draft. Pictures are shrunk to 2000 pixels in the browser first.
- **GitHub sign-in limited to one account id.** The site stores no password. The session is a signed cookie.
- **Owner checks live in `src/server`**, in every function that touches private data, because each server action can be called directly by anyone.
- **Milkdown Crepe** for writing. It shows formatted text while the stored text stays plain markdown.
- **A project is shown through a link with a random token.** Stopping it removes the token, and a new link gets a new one.

## Alternatives considered
- **AWS (DynamoDB and S3)**, the default in our conventions: cheap, but needs its own account, access keys and setup for a site hosted on Vercel.
- **Supabase:** database, pictures and sign-in in one, but free projects pause after about a week of little activity.
- **Markdown files in the repository:** simplest for a blog, but drafts and projects would be public.
- **A password kept in the site's settings:** no GitHub needed, but the site then has to guard against guessing.

## Consequences
- sw needs a GitHub OAuth app, and its callback address has to change with the domain.
- The first visit after a quiet spell takes a little longer while the database wakes.
- Vercel's free plan is for personal, non-commercial use, and its picture store stops serving for 30 days if the free limits are passed.
- Pictures that are no longer used are not cleaned up.

## References
- [How it fits together](../docs/diagrams/website.md)
- [Requirements](../requirements/website.md)
- [Neon pricing](https://neon.com/pricing), [Vercel Blob pricing](https://vercel.com/docs/vercel-blob/usage-and-pricing), [Supabase project pausing](https://supabase.com/kb/faqs/platform/free-project-pausing)
