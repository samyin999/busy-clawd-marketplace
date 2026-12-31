# What makes a good one

For anything that other people will have too. How a file is written is in [FORMAT.md](FORMAT.md). This is about what it should be like, and how to [test it](#testing).

**In short:** one clear idea, big shapes, few colors, and he always stays himself.

- [Costumes](#costumes)
- [Teams](#teams)
- [Characters](#characters)
- [Collections](#collections)
- [Animations](#animations)
- [For a terminal](#for-a-terminal)
- [Names, and what is fine](#names-and-what-is-fine)
- [Testing](#testing), with the [checklists](#checklists)
- [Building it into Clawd](#building-it-into-clawd)

## Costumes

### Known at a glance

He is about 50 pixels wide on the screen, and a mini is half that.

- **One outline and one detail.** If it needs its name to be recognised, take something away rather than adding more.
- **Two to four flat colors.** No outlines, no shading, no text, no company's logo.
- **Lines at least 2 thick**, or they are gone on a mini.
- **Each part works alone.** People mix them, so the hat has to make sense without the clothes.

### On light and on dark

People use both, so look at both.

![A chef in a pale color of its own is lost on a light screen, and in white he has an edge. A magician in ink is lost on a dark screen, and in black he shows](../docs/light-and-dark.png)

- **For white, use `w`.** It gets a thin gray edge by itself. A pale color of your own doesn't, and is gone on a light screen.
- **For black, use `k`.** `i` is his ink, and is gone on a dark screen. Most of a costume shouldn't be nearly black.
- **His eyes are dark**, so what is right beside them has to be light, or leave a hole there.

### Held or worn

An accessory is one or the other, and that decides what becomes of it while he works and sleeps.

![Asleep at his desk, a lollipop has dropped out of his hand and his glasses are still on](../docs/held-or-worn.gif)

| | Held | Worn |
| --- | --- | --- |
| In the file | `"on": "hand"` | `"on": "eyes"`, `"nose"`, `"neck"` or `"back"` |
| For | hammers, flowers, swords, a teddy | glasses, beards, scarves, wings |
| When he sleeps, or needs that hand | it lies on its side until he picks it up | it stays on him |

- **Could he put it down?** Then it is held. A tail isn't: it would drop off as he falls asleep. Make it a part of the clothes, which may reach out 3 at each side.
- **Held things** stand on his hand by their lowest row, so that is where the handle goes. They should look right lying down as well.
- **Worn things** move with his face or his body, and never cover his eyes.

### His face

- **Both eyes can always be seen:** looking to either side, blinking, smiling and asleep. A hood or a helmet has a hole for that, at least columns 2 to 21 and rows 3 to 8.
- **He turns round now and then.** From behind, a hat closes and clothes are plain by themselves. Draw a `back` only if something would be wrong there, such as a zip or a face.

## Teams

Clawd and his minis, dressed at once.

![Clawd as a baker at his laptop, with five muffins at theirs](../docs/team.png)

- **Clawd is the one in charge:** the captain, the doctor, the head chef. The minis are the crew.
- **Each mini differs from the next** in a color, a hat or a thing it holds, and all of them clearly belong together. One detail for each is enough at that size.
- **All its files are in one folder**, and the team names each of them.

## Characters

Somebody else in the place of a mini, of Clawd himself, or of either. A costume goes on them, and a character is there instead: nothing of them is left, and everything it does is its own.

- **As large as a mini**, which is 24 by 22 of its pixels. It is seen beside others, and at a laptop. In Clawd's place the same pictures are twice as large.
- **In Clawd's place it needs `idle`, `working` and `finish`.** Whatever else it has nothing for, it goes on with one of those. `idle` is there all day: let it stand still for most of it, with something small now and then.
- **Its own outline:** a light body with an edge in `k` shows on a light screen and on a dark one. Real black is fine where the style is known for it, as in Undertale, as long as enough of it is light.
- **Count its legs.** If it types with a paw, that is one of those it has, and no longer on the ground.
- **`done` and `failed` are told apart at a glance**, as that is what it is there for. Give it `arrives`, `message`, `clicked` and `leaves` too, or it only stands there then.
- **`working` is calm.** It goes on for minutes, so nothing in it flashes or hops about, and it doesn't begin again every second.
- **After somebody known, look at the real picture first**, and keep what it is known by.

## Collections

Any number of teams, costumes and animations that belong together, up to 100 costumes and 100 animations. In his wardrobe a collection is a folder that goes by its name, as **Basic** and **Extra** do.

- **One theme for all of it**, and a name that says what it is.
- **Everything in it has to be good.** It goes up as a whole or not at all, so leave out what you aren’t sure of.
- **Teams first:** the marketplace shows them one after another, and he does the animations in between.
- **One folder**, with folders in it if you like. Each team only has to name costumes that are in it too.

## Animations

### One small idea, told slowly

Here is the same idea twice. On the left it is all there, and nobody sees it.

![On the left the can, the water and the flower come and go all at once. On the right he looks, lifts the can, pours, watches the flower grow and smiles](../docs/rushed-or-slow.gif)

1. **He looks.** His eyes go first, and yours follow them.
2. **He gets ready.** An arm goes up, he crouches, something comes into his hand.
3. **It happens.** One thing, and quicker than the rest.
4. **He watches it.** Leave a second or more for that.
5. **He feels something about it.** A smile, a lean, a shrug.
6. **He stands as he did before.**

### It is there all day

- **`waiting`** ones come by now and then while he has nothing to do. **5 to 9 seconds** is right, and 10.4 is the most. Keep them calm: no flashing, no shaking, no long string of jumps.
- **`finished`** ones play when an answer is done, over and over in a day. They have **2.6 seconds** at most, so go straight to step 3: up, a happy face, done.

### It has to feel real

- **Nothing jumps.** What goes further needs more time. `node tools/check.mjs` says which step is too quick.
- **What he holds moves with his arm**, in the same step and by as much.
- **Things have weight.** `"pace": "faster"` for what falls, `"slower"` for what is thrown up.
- **Nothing goes through him, and nothing hangs in the air** unless it can fly.
- **Things come from somewhere:** up from behind the message box, down from above, or out of the ground like a plant. They leave the same way.
- **His body never bends.** He looks, leans, crouches, hops, walks and lifts his arms and feet. That is plenty.
- **He may have a hat on.** What lands on his head goes there with `"onHead": true`, and then it rests on the hat.

## For a terminal

There he is made of characters, and one dot is eight times as large.

![The same hat three times: finely drawn in the app, a smudge when that is squeezed into a terminal, and clear when it is drawn anew for one](../docs/for-a-terminal.png)

- **Never turn one into the other.** Draw it again for there, or leave it out: most are for the app alone, and that is fine.
- **One thing at most, on his head.** It has to be known by its outline in a dozen dots, and he always stays himself. There are no teams.
- **It never changes its shape**, whatever he does. `node tools/check.mjs` must not name any character with too many colors.
- **Draw the one for a mini anew too**, with only what it is known by. Without it only Clawd can wear it.
- These go in the `costumes-cli` and `animations-cli` of a collection, and never show up in the app or VS Code.

## Names, and what is fine

Short, plain and up to 30 letters. A pun is welcome.

- **Characters from games and films** are fine as fan work, without the maker's logo.
- **Yours, or yours to share.** Say who made it if it wasn't you.
- **Nothing sexual, hateful, or mean about a real person.**

## Testing

| | How | What it tells you |
| --- | --- | --- |
| **The file** | `node tools/check.mjs <file or folder>` | whether it can be read, eyes that are hidden, colors that are gone on a dark screen, things that move too fast |
| **The look** | drop it on [Post yours](https://samyin999.github.io/busy-clawd-marketplace/#post) | him in it, on a light and on a dark screen, at his computer and asleep |
| **The real thing** | wear it for a while. In `/clawd`, under **Animations**, **Only this one** has him do what you pick | everything else, below |

None of them can tell whether it is good. That is what the lists are for.

### Checklists

**A costume or a team**

- [ ] I know what it is without reading its name
- [ ] on a light screen, and on a dark one
- [ ] at each of his five computers. Behind the laptop only his head and his hands show
- [ ] with his arms up, as when an answer is done
- [ ] asleep: what he holds lies beside him, and what he wears is still on
- [ ] from behind
- [ ] on a mini
- [ ] each part by itself, and with a hat or clothes from another costume

**A hat for a terminal**

- [ ] I know what it is without reading its name
- [ ] on a light screen, and on a dark one
- [ ] on Clawd, and on a mini

**An animation**

- [ ] somebody who sees it once can say what happened
- [ ] his eyes go first, and there is a moment to look at it
- [ ] from its first moment to its last nothing jumps, and nothing goes through him
- [ ] what he holds stays in his hand
- [ ] it ends as it began
- [ ] with a tall hat on
- [ ] on a light screen, and on a dark one
- [ ] ten times in a row, and it still isn't annoying

## Building it into Clawd

This is for a pull request to [busy-clawd](https://github.com/samyin999/busy-clawd) itself, so that everybody has it from the start. For anything else, just post it.

1. The parts go into `HATS`, `CLOTHES` and `ACCESSORIES` in `hooks/costumes.ts`. An id stays for good, because people's choices are kept by it.
   Each also has a file in `Basic/costumes-desktop` or `Extra/costumes-desktop`, under its name in small letters with `-` between the words. It is written like any other costume, and has to look the same as far as a file can.
2. A team goes into `CREWS` in `hooks/crews.ts`, with `also` for words that people might search for. It is in the Extra collection by itself. What is in Basic is chosen in `hooks/packs.ts`.
3. Run the tests:

   ```
   claude plugin validate --strict .
   claude plugin test .
   ```

   `dressed`, `wardrobe` and `held` try everything there is to wear by themselves: that it stays inside his space, keeps clear of his eyes, moves with him without a jump, shows on a mini, and that a held thing is never there twice. A set needs no tests of its own, unless it does something that none did before.
