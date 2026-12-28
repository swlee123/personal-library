# Website

## Who can open what

```mermaid
flowchart LR
  visitor[Visitor] --> landing[Landing page] --> writing[Published writing]
  visitor -->|link from sw| shared[One shared project]
  visitor -->|anything private| login[Sign in]
  login --> github[GitHub] -->|sw's account id| owner[sw]
  github -->|anyone else| login
  owner --> drafts[Drafts and writing page]
  owner --> projects[Projects]
  owner --> library[3D library]
```

## A writing's life

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> Published: publish
  Published --> Archived: archive
  Archived --> Published: publish again
```

## Where things are kept

```mermaid
flowchart LR
  browser[Browser] --> pages[src/app: pages, src/actions.ts: changes]
  pages --> server[src/server: checks for the owner, then reads or writes]
  server --> db[(Postgres: writings, projects, library items)]
  server --> blob[(Picture store)]
```
