# Library room

## Visitor flow

```mermaid
flowchart LR
  room[Room with the fire] -->|click a bookcase| rack[Whole bookcase]
  rack -->|swipe sideways| rack
  rack -->|zoom in, or click a shelf| shelf[Close to a shelf]
  shelf -->|zoom out| rack
  rack -->|click an item| item[Open item]
  shelf -->|click an item| item
  room -->|Full list: search| item
  link[Shared link] --> item
  item -->|related item| item
  item -->|put back| rack
  rack -->|back| room
```

## Where the items come from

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
  data[content/library.json] --> things[Items and signs] --> site
  files -->|light at each shelf| things
```
