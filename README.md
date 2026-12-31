# busy-clawd marketplace

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/lineup-dark.gif">
  <img src="docs/lineup-light.gif" alt="Six Clawds on a message box: a shark, one who flies a kite, a beekeeper, one who waters a flower, one who is flat broke, and salmon sushi">
</picture>

Costumes and animations for [busy-clawd](https://github.com/samyin999/busy-clawd), made by and for Clawd enjoyers. All of it is free, and always will be.

### → [Open the marketplace](https://samyin999.github.io/busy-clawd-marketplace/)

## Get one

Press **Download** and put the file in the folder it names. A **collection** has many at once: teams, costumes and animations that belong together. A few seconds later he has it. You need busy-clawd 3.0.0 or newer, and 3.3.0 for a character.

## Make one

No drawing and no code. Just ask Claude Code:

> make busy-clawd a costume of a beekeeper

> make busy-clawd an animation in which he flies a kite

Then drop the file, or the folder of a team or a whole collection, on **[Post yours](https://samyin999.github.io/busy-clawd-marketplace/#post)**, see him in it, and share it, with GitHub or without an account. Or press **Copy the prompt** there, and your own Claude shares it for you. Every post is looked at before it goes up, usually within a day.

- **[Make your own](making/README.md):** your first animation, step by step
- **[What makes a good one](making/STANDARDS.md):** the standards, and how to test yours
- **[How a file is written](making/FORMAT.md):** every letter and number

## Good to know

- **It's safe:** a file only holds letters, colors and numbers, and nothing in it is ever run.
- **Hearts and sharing** need no account, and no addresses are kept. A name you type is only a name.
- **Taking yours down:** you get a code when you share something. Type it in at the bottom of Post yours. If you posted on GitHub, delete what's in your post there.
- **Sharing** means that you made it or may share it, and that anyone may use it and change it.
- **Something shouldn't be there?** Press **Report** on it.

Fan-made. Not from Anthropic or any game company. The code is under the [MIT licence](LICENSE).

<details><summary><b>Working on the marketplace</b></summary>

| | |
| --- | --- |
| `making/` | the guides. `FORMAT.md` comes from busy-clawd by itself |
| `site/` | the page (`node site/preview.mjs` makes one to look at) |
| `bot/` | reads the posts, checks each file and makes the page. It runs on GitHub and can't change the code |
| `bot/reviewed.json` | what was looked at of the posts on GitHub, and exactly which version of it |
| `posts/` | what was shared without an account and may be on the page |
| `hearts/`, `share/` | the little programs that count the hearts, and take in what is shared |
| `examples/` | what the marketplace began with. What is added to `examples/list.json` is posted by itself |
| `clawd/` | busy-clawd's own code, which reads and draws each file (`node clawd/update.mjs <busy-clawd folder>`) |
| `tools/` | checking a file (`node tools/check.mjs <file or folder>`), looking at posts before they go up, and trying the page |
| `test/` | `node --test` |

</details>
