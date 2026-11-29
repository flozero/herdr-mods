# Using Herdr to manage agents

A 22-minute talk: Herdr, worktrees, mods, one workflow, demos. Slides in English, speaker notes in French.

```sh
./fetch-cats.sh          # once, to have the cat GIFs offline (cats/, not committed)
xdg-open index.html      # or open it in any browser
```

Without `cats/`, the GIFs load from Giphy; without a network, a placeholder takes their place.

## Keys

| Key | |
| --- | --- |
| `→` `Space` `Enter`, or a click on the right half | next slide (the first move starts the clock) |
| `←` `Backspace`, or a click on the left half | previous slide |
| `N` | speaker notes, with the time spent against the plan |
| `P` | presenter window: clock, notes, next slide; both windows stay in step |
| `T` / `R` | pause or start the clock / reset it |
| `O` | every slide, to jump to one |
| `F` | full screen |

Each slide has a time budget (`data-time`, 22:30 in all). The notes and the presenter window say whether you are ahead or behind.

## Demos

Five amber slides. Before the talk:

1. **Sidebar** (2 min): 4 agents running, one Blocked, one Done.
2. **Linear** (2:30): a small issue in a repo with a quick setup, the `my-main` layout on.
3. **Sentry** (2 min): an error to show.
4. **GitLab** (2 min): an open merge request.
5. **No issue** (2:30): the excalidraw MCP connected (`/mcp`).

## Cats

From Giphy: [Herding the cats](https://giphy.com/gifs/fleischerstudios-chaos-herding-cats-getting-organized-a26x9e7W5GdFfX7XxB) (Fleischer Studios) and other cat GIFs found on [giphy.com/explore/cat-chaos](https://giphy.com/explore/cat-chaos), [herding-cats](https://giphy.com/explore/herding-cats) and [many-cats](https://giphy.com/explore/many-cats). Each `<img data-cat="…">` in `index.html` is a Giphy id; change one and run `./fetch-cats.sh` again.
