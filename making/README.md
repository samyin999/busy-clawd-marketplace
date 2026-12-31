# Make your own

You don't have to draw or write code. Tell Claude what you would like, and look at what comes out.

## Ask Claude

In Claude Code, with busy-clawd 3.0.0 or newer, or 3.3.0 for a character:

> make busy-clawd a costume of a beekeeper

> make busy-clawd a team of a baker and two muffins

> make busy-clawd an animation in which he flies a kite

A few seconds later it is in his wardrobe. Type `/clawd` to open that. Beside an animation, **Only this one** has him do it soon.

Not quite right? Say what: "the hat is too small", or "slower, and let him watch it for longer".

## Or write one yourself

![A balloon floats down to Clawd. He catches it, smiles, lets it go and watches it fly off](../docs/first-animation.gif)

This is all of it. Save it as `balloon.json` in `~/.claude/busy-clawd/animations-desktop`:

```json
{
  "name": "Catches a balloon",
  "when": "waiting",
  "things": {
    "balloon": {
      "comes": "above",
      "picture": [
        ".rrr.",
        "rrwrr",
        "rrrrr",
        ".rrr.",
        "..R..",
        "..l..",
        "..l..",
        "..l.."
      ]
    }
  },
  "steps": [
    { "takes": 6, "eyes": [3, -3] },
    { "takes": 18, "eyes": [3, 0], "arms": [0, 4], "move": { "balloon": [26, 11] } },
    { "takes": 12, "look": "happy" },
    { "takes": 16, "look": "open", "eyes": [3, -3], "arms": [0, 7], "pace": "faster",
      "move": { "balloon": "away" } },
    { "takes": 10 },
    { "takes": 6, "eyes": [0, 0], "arms": [0, 0] }
  ]
}
```

The picture is a letter for each pixel: `r` is red, `l` is gray, `.` is nothing. A step says how things are **at its end**, and `takes` is how long he has for it, in tenths of a second.

| Step | What happens | Why |
| --- | --- | --- |
| 1 | He looks up | His eyes go first, so you look there too |
| 2 | The balloon floats down into his hand | It moves in the same step as his arm |
| 3 | He smiles at it | A moment to see what it is |
| 4 | He lets go, and it flies off | The way it came, and faster and faster |
| 5 | He watches it go | Nothing moves, and that is fine |
| 6 | He stands as he did before | The next thing can begin |

Change a number, save, and he has the new one a few seconds later. Everything else he can do is in [How a file is written](FORMAT.md).

## Test it

1. **Does it hold up?** With this repository on your computer, and [Node](https://nodejs.org):

   ```
   node tools/check.mjs balloon.json
   ```

   It says what is wrong, and what could be better. For a team or a collection, give it the whole folder.
2. **Does it look right?** Drop it on [Post yours](https://samyin999.github.io/busy-clawd-marketplace/#post). It shows him on a light and on a dark screen, and in a costume also at his computer and asleep. Nothing is sent by that.
3. **Is it good?** Go through [the checklist](STANDARDS.md#checklists).

## Share it

On the same page, press **Share it with GitHub**, and then **Create** there: it goes up under your GitHub name. Or press **Share it without your GitHub account**, type a name, and press **Share it without GitHub**. Then keep the code you get, in case you want to take it down one day.

Somebody looks at it, and usually within a day it is up.

**A whole collection** goes the same way: put its costumes, teams and animations in one folder, drop that on the page, and say what it is called. [What makes a good one](STANDARDS.md#collections).

Or press **Copy the prompt** there, and paste it into Claude Code with what you want to share.
