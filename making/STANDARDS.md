# What a good set lives up to

For a costume or a team that other people will wear, whether it is a file to share or built into Clawd. How a file is written is in [FORMAT.md](FORMAT.md); this is what it has to be like. The checklist is at the end.

A **set** is an outfit: a hat, clothes and an accessory, or two of those. A **team** is Clawd and his five minis dressed at once.

## The app and the terminal

What is for the app and VS Code's chat panel, and what is for a terminal, are in folders of their own, `costumes-desktop` and `costumes-cli`, and neither is ever shown in the other place.

- **Never turn one into the other.** What looks good in the app is a smudge in a terminal, whose dots are eight times as large. Draw it again for there, or leave it out: most sets are for the app alone, and that is fine.
- In a terminal everyone wears **one thing at most, on their head**. He always stays himself, and it has to be known by its outline in a dozen dots.
- It is a part of him there and never changes its shape. So `node tools/check.mjs` must not name any character with too many colors, for him or for a mini.
- The rest of this page is about the app. For a terminal, look at the hat on light and on dark, and draw the one for a mini anew.

## Known at a glance

He is about 50 pixels wide on the screen, and a mini is half that.

- One clear outline and one detail. If it needs its name to be recognised, take something away rather than adding more.
- Two to four flat colors. No outlines, no shading, no text, and no company's logo.
- Lines at least 2 thick, or they are gone on a mini.
- Each part works alone. People mix them, so the hat has to make sense without the clothes.

## On light and on dark

People use both, so look at both. He stands on almost white, and on almost black.

- **White and very pale things** need a gray or colored row at their edge, or they are gone on a light screen.
- **Black** is `k`, which still shows on a dark screen. `i`, his ink, doesn't. Most of a set shouldn't be nearly black.
- **His eyes are dark**, so what is right beside them has to be light, or leave a hole there.

## Held or worn

An accessory is one or the other, and that decides what becomes of it while he works.

| | Held | Worn |
|---|---|---|
| In a file | `"on": "hand"` | `"on": "eyes"`, `"nose"`, `"neck"` or `"back"` |
| Built in | `isHeld: true`, as with `tool(...)` | without it |
| For | hammers, flowers, swords, a teddy | glasses, beards, scarves, wings |
| When he falls asleep, or needs that hand | tips over and lies on its side until he picks it up | stays on him |

- **Could he put it down?** Then it is held. Anything that is a part of him, such as a tail, isn't: held, it would drop off as he falls asleep. Make it a part of the clothes, which may reach out 3 at each side.
- **Held things** stand on his hand by their lowest row, so that is where the handle goes. They should still look right lying on their side.
- **Worn things** move with his face or his body, and never cover his eyes.

## His face

- Both eyes can be seen at all times: looking to either side, blinking, smiling and asleep. A hood or a helmet has a hole for that, at least columns 2 to 21 and rows 3 to 8.
- He turns round now and then. From behind, a hat closes and clothes are plain by themselves. Draw a `back` only if something would be wrong there, such as a zip or a face.

## Teams

- **Clawd is the one in charge:** the captain, the doctor, the head chef. The minis are the crew.
- **Each mini differs from the next** in a color, a hat or a thing it holds, and all of them clearly belong together.
- One detail for each mini is enough at that size.
- All its files are in one folder, and the team names each of them.

## Names

Short, plain and up to 30 letters. A pun is welcome. Characters from games and films are fine as fan work, without the maker's logo.

Nothing sexual, hateful, or mean about a real person. Post only what you made yourself or may share, and say who made it if it wasn't you.

## Checklist

Put it on and look at all of these. In `/clawd` you can pick his computers one at a time, under **Animations**.

- [ ] on a light screen, and on a dark one
- [ ] at each of his five computers. Behind the laptop only his head and his hands show, so it should still be clear from those
- [ ] with his arms up, as when an answer is done
- [ ] asleep: what he holds lies beside him, and what he wears is still on
- [ ] from behind
- [ ] on a mini
- [ ] each part by itself, and with a hat or clothes from another set
- [ ] an animation from its first moment to its last: nothing jumps, and nothing goes through him

## Building it into Clawd

1. In [busy-clawd](https://github.com/samyin999/busy-clawd), the parts go into `HATS`, `CLOTHES` and `ACCESSORIES` in `hooks/costumes.ts`. An id stays for good, because people's choices are kept by it.
   Each also has a file in `costumes-desktop/Basic` or `/Extra`, under its name in small letters with `-` between the words. Those are put into everybody's folder, where they can be looked at and changed. It is written like any other costume, and has to look the same as far as a file can.
2. A team goes into `CREWS` in `hooks/crews.ts`, with `also` for words that people might search for. It is in the Extra pack by itself. What is in Basic is chosen in `hooks/packs.ts`.
3. Run the tests:

   ```
   claude plugin validate --strict .
   claude plugin test .
   ```

   `dressed`, `wardrobe` and `held` try everything there is to wear by themselves: that it stays inside his space, keeps clear of his eyes, moves with him without a jump, shows on a mini, and that a held thing is never there twice. A set needs no tests of its own, unless it does something that none did before.
4. They can't tell whether it looks good, or whether it can be seen on a light screen. That is what the checklist is for.
