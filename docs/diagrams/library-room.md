# Library room

## Visitor flow

```mermaid
flowchart LR
  room[Room with the fire] -->|click a shelf| shelf[Close to a shelf]
  shelf -->|click a book| book[Open book]
  room -->|All books: search| book
  link[Shared link] --> book
  book -->|put back| shelf
  shelf -->|back| room
```

## Where the books come from

```mermaid
flowchart LR
  subgraph later [Later]
    save[Saved from phone or laptop] --> backend[AWS backend: extract, summarise, tag]
  end
  backend -.-> data
  hand[Edited by hand] --> data[content/library.json]
  data --> check[check-library] --> build[Vite build] --> vercel[Vercel]
```

## Where the light comes from

```mermaid
flowchart LR
  sizes[src/scene/room.json] --> script[scripts/build_room.py: model, sun, sky, fire] --> files[src/assets/room: model and light images]
  sizes --> site[Room in the browser]
  files --> site
  data[content/library.json] --> books[Books and signs] --> site
  files -->|light at each shelf| books
```
