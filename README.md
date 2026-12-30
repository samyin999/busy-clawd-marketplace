# busy-clawd marketplace

Animations and costumes for [busy-clawd](https://github.com/samyin999/busy-clawd), made by and for Clawd enjoyers.

**[Open the marketplace](https://samyin999.github.io/busy-clawd-marketplace/)**

Everything is free, and always will be. Fan-made, not from Anthropic or any game company.

## Getting one

Press **Download** and put the file where the page says, in `~/.claude/busy-clawd`. A few seconds later it is in his wardrobe. You need busy-clawd 3.0.0 or newer.

## Posting yours

1. Ask Claude Code to make one: "make busy-clawd a costume of a beekeeper". Here is [how a file is written](making/FORMAT.md), and [what a good one lives up to](making/STANDARDS.md).
2. Drop the file on [Post yours](https://samyin999.github.io/busy-clawd-marketplace/#post). It shows him in it, and says if something is wrong.
3. Press the button. GitHub opens with everything filled in, and you press **Create**.

Every post is looked at before it goes up, usually within a day. To change yours, edit it on GitHub. To take it down, delete what is in it.

A file only holds letters, colors and numbers. Nothing in it is ever run.

## Good to know

- Each post is an [issue](https://github.com/samyin999/busy-clawd-marketplace/issues?q=label%3Alive).
- Hearts need no account. They are counted by the little program in [hearts](hearts), which keeps no names and no addresses.
- By posting you say that you made it or may share it, and that anyone may use it and change it.
- Something shouldn't be there? Press **Report** on it.

The code is under the [MIT licence](LICENSE).

<details><summary>How it works</summary>

| | |
| --- | --- |
| `bot/` | reads the issues, checks each file, and makes the page. It runs on GitHub and can't change the code |
| `bot/reviewed.json` | what was looked at, and exactly which version of it |
| `clawd/` | busy-clawd's own code, which reads and draws each file (`node clawd/update.mjs <busy-clawd folder>`) |
| `examples/` | what the marketplace began with. What is added to `examples/list.json` is posted by itself |
| `site/` | the page (`node site/preview.mjs` makes one to look at) |
| `tools/` | looking at posts before they go up, and trying the page |
| `test/` | `node --test` |

</details>
