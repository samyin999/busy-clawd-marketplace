// Plays him as his own `clawd.tsx` does, on a canvas, and only while it can be seen. The same as on the page with everything he does.
const START = { act: 'idle', task: 'reply', computer: 0, helpers: [], born: 999 }
const NONE = { him: {}, minis: [{}, {}, {}, {}, {}] }
/** How many of the screen's pixels each of his gets: as many as there is room for, and always a whole number. */
const sizeOf = canvas => {
  const dpr = window.devicePixelRatio || 1, wide = Number(canvas.style.getPropertyValue('--w'))
  const style = getComputedStyle(canvas.parentElement)
  const room = canvas.parentElement.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
  const each = Math.max(1, Math.min(Math.round((canvas.dataset.most ?? 3.5) * dpr), Math.floor((room * dpr) / wide)))
  return { dpr, each, width: `${(wide * each) / dpr}px`, height: `${(Mod.HEIGHT * each) / dpr}px` }
}
class Player {
  constructor(canvas, story, style) { Object.assign(this, { canvas, story, style, pen: canvas.getContext('2d') }); this.reset() }
  reset() {
    const { story } = this
    this.at = 0; this.beat = 0; this.time = story.time ?? 0; this.room = story.room ?? 0
    this.worn = Mod.everyoneFrom(story.wears ?? NONE)
    this.doing = { ...START, ...story.from }
    this.live = Mod.begin(this.doing, this.worn, story.arrives?.(), 5, story.ticks?.() ?? {}, this.time)
    this.live.outfit = this.worn.him
    this.live.helpers.forEach(h => { h.wears = this.worn.minis[h.look] })
  }
  tell(what) { this.doing = { ...this.doing, ...what }; Mod.hear(this.live, this.doing) }
  press([x, y]) { Mod.press(this.live, this.room, { type: 'down', button: 'left', x: 0, y: 0, fine: { x: x / Mod.PER_COLUMN, y: y / Mod.PER_ROW } }, () => this.parts()) }
  step() {
    const { story, room, live: l } = this
    if (story.loop && this.at >= story.loop) this.at = 0
    story.on?.[this.at]?.(this)
    this.at += 1
    this.time += Mod.FRAME_MS
    l.now = this.time
    l.isTwelve = false
    this.beat = (this.beat + 1) % Mod.FRAMES_PER_TICK
    // In a picture nothing happens by itself, and it may be looked at for longer than he would stay awake.
    if (!story.isReal) {
      l.untilIdle = l.untilSilly = 1e9
      if (l.scene === 'idle' && l.wanted === 'idle') l.since = Math.min(l.since, 1200)
      if (l.scene === 'spent' && l.since >= 1200) l.since -= 480
    }
    if (this.beat === 0) Mod.tick(l, true, room)
    Mod.deliver(l, room, false); Mod.move(l, room, false); Mod.step(l, false)
    return this.beat === 0 || Mod.isTypingAway(l) || Mod.isMoving(l) || Mod.isGreeting(l)
  }
  parts() {
    const { live, room, style } = this
    Mod.paint.isCoarse = style !== undefined
    Mod.paint.isCoarsest = style === 'quarters'
    Mod.greet(live, false)
    const parts = Mod.frame(live.scene, Mod.timeOf(live), live.computer, live.shown, { helpers: Mod.typing(live), room, most: live.most, swarm: live.swarm, tiny: live.tiny }, Mod.dropOf(live), Mod.idleOf(live), live.lids.shut > 0, Mod.betweenOf(live))
    Mod.paint.isCoarse = Mod.paint.isCoarsest = false
    return parts
  }
  draw() {
    const { canvas, pen } = this
    const { dpr, each, width, height } = sizeOf(canvas), wide = Mod.WIDTH + this.room * Mod.HELPER_WIDTH
    if (this.each !== each || this.dpr !== dpr) {
      Object.assign(this, { each, dpr })
      canvas.width = wide * each; canvas.height = Mod.HEIGHT * each
      Object.assign(canvas.style, { width, height })
    }
    pen.clearRect(0, 0, canvas.width, canvas.height)
    const box = (x, y, w, h, color) => {
      const [left, top] = [Math.round(x * each), Math.round(y * each)]
      pen.fillStyle = color; pen.fillRect(left, top, Math.round((x + w) * each) - left, Math.round((y + h) * each) - top)
    }
    if (this.style === undefined) this.parts().forEach(one => box(...one)); else this.characters(this.parts(), box)
  }
  /** The same as a terminal has it: each character is two dots across and four down, and a dot is two of his pixels wide and high. */
  characters(parts, box) {
    Mod.Cells.cells(parts, this.room, this.style).forEach((row, j) => {
      let i = 0
      row.map(Mod.Cells.inked).forEach(({ text, color, backgroundColor }) => [...text].forEach(one => {
        if (backgroundColor) box(i * 4, j * 8, 4, 8, backgroundColor)
        const mask = Mod.Cells.BLOCKS.indexOf(one)
        for (let bit = 0; bit < 8 && mask > 0; bit++) if ((mask >> bit) & 1) box(i * 4 + (bit % 2) * 2, j * 8 + (bit >> 1) * 2, 2, 2, color)
        i += 1
      }))
    })
  }
  /** One good moment of it, for when nothing may move. */
  hold() { this.reset(); for (let i = 0; i <= (this.story.still ?? 30); i++) this.step(); this.draw() }
}
