const unit = n => Math.min(1, Math.max(0, n))

// The audio thread runs these continuous voices. Frames only set their targets.
function voice(ctx, source, destination, type, q) {
  const filter = ctx.createBiquadFilter()
  filter.type = type
  filter.Q.value = q
  const volume = ctx.createGain()
  volume.gain.value = 0
  source.connect(filter).connect(volume).connect(destination)
  return (time, frequency, gain, lag = 0.05) => {
    filter.frequency.setTargetAtTime(frequency, time, lag)
    volume.gain.setTargetAtTime(gain, time, lag)
  }
}

function buffer(ctx, seconds, sample) {
  const result = ctx.createBuffer(1, Math.round(seconds * ctx.sampleRate), ctx.sampleRate)
  const data = result.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = sample(i / ctx.sampleRate)
  return result
}

export class DriveAudio {
  constructor() {
    this.enabled = false
    this.paused = false
    this.gear = null
    this.lastImpact = -1
  }

  build() {
    const ctx = this.ctx = new AudioContext()
    const master = this.master = ctx.createGain()
    master.gain.value = 0
    const rumbleCut = ctx.createBiquadFilter()
    rumbleCut.type = 'highpass'
    rumbleCut.frequency.value = 32
    rumbleCut.Q.value = -3
    master.connect(rumbleCut).connect(ctx.destination)

    // A V8 fires four times per revolution. Lower orders add body at high revs.
    const motor = this.motor = ctx.createOscillator()
    const harmonics = new Float32Array([
      0, .2, .68, -.23, 1, -.1, .38, -.14, .58, .16, -.19, .13, -.39, .09, .12, -.07, .17
    ])
    motor.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(harmonics.length), harmonics))
    motor.frequency.value = 15
    this.engine = voice(ctx, motor, master, 'lowpass', -3)

    // A shared noise loop provides intake rasp, wind and road textures. A
    // slow, shallow pitch wobble breaks up a perfectly even mechanical tone.
    const noise = ctx.createBufferSource()
    noise.buffer = buffer(ctx, 2.7, () => Math.random() * 2 - 1)
    noise.loop = true
    const wobble = voice(ctx, noise, motor.detune, 'lowpass', -3)
    wobble(ctx.currentTime, 26, 330)
    this.intake = voice(ctx, noise, master, 'bandpass', 1.1)
    this.road = voice(ctx, noise, master, 'lowpass', -3)
    this.wind = voice(ctx, noise, master, 'bandpass', .65)
    this.rush = voice(ctx, noise, master, 'bandpass', 1.6)
    this.skid = voice(ctx, noise, master, 'bandpass', 14)
    this.thump = buffer(ctx, .4, t =>
      .75 * Math.sin(2 * Math.PI * (94 - 110 * t) * t) * Math.exp(-15 * t) +
      .22 * (Math.random() * 2 - 1) * Math.exp(-36 * t))
    motor.start()
    noise.start()
  }

  // Called from a user gesture to unlock audio in browsers with autoplay limits.
  enable(on) {
    if (on && !this.ctx) {
      try {
        this.build()
      } catch {
        this.ctx?.close().catch(() => {})
        this.ctx = null
        return false
      }
    }
    this.enabled = on
    this.mix()
    return this.enabled
  }

  pause(on) {
    this.paused = on
    this.mix()
  }

  mix() {
    const ctx = this.ctx
    if (!ctx) return
    clearTimeout(this.suspendTimer)
    const live = this.enabled && !this.paused
    this.master.gain.setTargetAtTime(live ? 1 : 0, ctx.currentTime, live ? .045 : .012)
    if (live) {
      ctx.resume().catch(() => {})
    } else {
      // Fade before suspending so even a pause at full throttle stays quiet.
      this.suspendTimer = setTimeout(() => ctx.suspend().catch(() => {}), 110)
      this.gear = null
    }
  }

  update(dt, {speed, rpm, gear, throttle, slip, boost, offroad, brake}) {
    if (!this.enabled || this.paused) return
    const now = this.ctx.currentTime
    const velocity = Math.abs(speed)
    const pace = unit(velocity / 72)
    const roll = unit(velocity / 13)
    const rev = unit((rpm - 900) / 7500)
    const slide = unit((Math.abs(slip) - 1.7) / 6)
    if (this.gear !== null && gear > this.gear && this.gear > 0) this.cut = .11
    this.gear = gear
    this.cut = Math.max(0, (this.cut || 0) - dt)
    const load = unit(throttle) * (1 - .85 * unit(this.cut / .085))

    this.motor.frequency.setTargetAtTime(rpm / 60, now, .043)
    this.engine(now, 350 + rev * 265 + load * 570, .082 + .044 * rev + .112 * load)
    this.intake(now, 160 + 460 * rev, .055 + .12 * load)
    this.road(now, offroad ? 480 : 225, roll * (offroad ? .44 : .14) + .076 * pace)
    this.wind(now, 330 + 480 * pace, .18 * pace ** 1.4)
    this.rush(now, boost ? 1600 + 550 * rev : 740, boost ? .22 : 0, .095)
    this.skid(now, 870 + 200 * pace - 170 * slide,
      offroad ? 0 : roll * (.66 * slide + (brake ? .1 : 0)), .032)
  }

  impact(strength) {
    if (!this.enabled || this.paused || strength <= 0) return
    const ctx = this.ctx
    if (ctx.currentTime - this.lastImpact < .18) return
    this.lastImpact = ctx.currentTime
    const hit = ctx.createBufferSource()
    hit.buffer = this.thump
    hit.playbackRate.value = 1.2 - .36 * unit(strength)
    const volume = ctx.createGain()
    volume.gain.value = .42 * Math.sqrt(unit(strength))
    hit.connect(volume).connect(this.master)
    hit.start()
  }
}
