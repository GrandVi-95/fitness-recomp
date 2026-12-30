"use client"

import { useEffect } from "react"

// iOS Safari has no navigator.vibrate, so the end of a rest is signalled with
// a short WebAudio beep. iOS only lets an AudioContext play after it was
// created/resumed inside a user gesture — so we unlock it on the first tap.

type AudioCtor = typeof AudioContext
let ctx: AudioContext | null = null

function getCtor(): AudioCtor | null {
  if (typeof window === "undefined") return null
  const w = window as Window & { webkitAudioContext?: AudioCtor }
  return window.AudioContext ?? w.webkitAudioContext ?? null
}

/** Must be called from a user gesture (tap / key). Safe to call repeatedly. */
export function unlockRestBeep(): void {
  const Ctor = getCtor()
  if (!Ctor) return
  try {
    if (!ctx) ctx = new Ctor()
    if (ctx.state === "suspended") void ctx.resume()
    // A silent 1-sample buffer completes the unlock on older iOS.
    const buf = ctx.createBuffer(1, 1, 22050)
    const src = ctx.createBufferSource()
    src.buffer = buf
    src.connect(ctx.destination)
    src.start(0)
  } catch {
    /* audio unavailable — ignore */
  }
}

/** Two short beeps. No-op until unlocked by a prior gesture. */
export function playRestBeep(): void {
  if (!ctx) return
  try {
    if (ctx.state === "suspended") void ctx.resume()
    const t0 = ctx.currentTime
    for (const offset of [0, 0.25]) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = "sine"
      osc.frequency.value = 880
      gain.gain.setValueAtTime(0.0001, t0 + offset)
      gain.gain.exponentialRampToValueAtTime(0.4, t0 + offset + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + offset + 0.18)
      osc.connect(gain).connect(ctx.destination)
      osc.start(t0 + offset)
      osc.stop(t0 + offset + 0.2)
    }
  } catch {
    /* ignore */
  }
}

/** Unlocks the beep on the first tap/key while the calling component is mounted. */
export function useRestBeepUnlock(): void {
  useEffect(() => {
    const unlock = () => unlockRestBeep()
    window.addEventListener("pointerdown", unlock, { passive: true })
    window.addEventListener("keydown", unlock)
    return () => {
      window.removeEventListener("pointerdown", unlock)
      window.removeEventListener("keydown", unlock)
    }
  }, [])
}
