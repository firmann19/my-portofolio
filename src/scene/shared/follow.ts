/** Satu nilai yang mengejar tujuannya tanpa memantul. Penyelesaiannya eksak, jadi stabil di frame lambat. */
export class Follow {
  value: number
  velocity = 0

  constructor(value = 0) {
    this.value = value
  }

  /** speed: makin besar makin cepat; tujuannya tercapai dalam kira-kira 5 / speed detik. */
  step(goal: number, speed: number, delta: number) {
    const gap = this.value - goal
    const pull = (this.velocity + speed * gap) * delta
    const fade = Math.exp(-speed * delta)
    this.value = goal + (gap + pull) * fade
    this.velocity = (this.velocity - speed * pull) * fade
    return this.value
  }

  snap(value: number) {
    this.value = value
    this.velocity = 0
  }
}
