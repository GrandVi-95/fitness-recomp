"use client"

import { useState, useRef, useEffect, useCallback } from "react"

// ─── Tap-to-record / tap-to-stop voice capture ──────────────────────────────
// Shared by the nutrition page's voice log and the recipe creator. The hook
// owns the MediaRecorder, the timer and the idle → recording → processing
// state; the caller only decides what to do with the recorded audio.

export type VoiceState = "idle" | "recording" | "processing"

export const formatVoiceTimer = (s: number) =>
  `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`

function getSupportedMimeType(): string {
  const types = ["audio/webm", "audio/mp4", "audio/ogg;codecs=opus"]
  for (const t of types) {
    if (typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(t)) return t
  }
  return "audio/webm"
}

interface Options {
  /** Receives the recording as raw base64 (no data: prefix) + its base MIME
   *  type. Call `setError` for a user-facing failure; a thrown error shows
   *  the generic "analysis failed" message. */
  onAudio: (audioBase64: string, mimeType: string, setError: (msg: string | null) => void) => Promise<void>
  /** Shown when the browser has no getUserMedia. */
  unsupportedMessage?: string
}

// Auto-stop so the upload stays under the server's 3 MB audio cap (and
// Vercel's 4.5 MB body limit) — iOS AAC at ~128 kbps is ~2 MB at 2 minutes.
const MAX_RECORDING_SECS = 120
const MAX_AUDIO_BYTES = 3 * 1024 * 1024

export function useVoiceRecorder({ onAudio, unsupportedMessage = "הדפדפן אינו תומך בהקלטת שמע" }: Options) {
  const [voiceState, setVoiceState] = useState<VoiceState>("idle")
  const [voiceTimer, setVoiceTimer] = useState(0)
  const [voiceError, setVoiceError] = useState<string | null>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef   = useRef<Blob[]>([])
  const timerRef         = useRef<ReturnType<typeof setInterval> | null>(null)
  const autoStopRef      = useRef<ReturnType<typeof setTimeout> | null>(null)
  const mediaStreamRef   = useRef<MediaStream | null>(null)
  // Latest callback — the recorder's onstop closure outlives the render that created it
  const onAudioRef = useRef(onAudio)
  useEffect(() => { onAudioRef.current = onAudio })

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
      if (autoStopRef.current) clearTimeout(autoStopRef.current)
      mediaStreamRef.current?.getTracks().forEach((t) => t.stop())
    }
  }, [])

  const processVoiceRecording = useCallback(async (mimeType: string) => {
    setVoiceError(null)
    try {
      const baseMime    = mimeType.split(";")[0] || "audio/webm"
      const blob        = new Blob(audioChunksRef.current, { type: baseMime })
      if (blob.size > MAX_AUDIO_BYTES) {
        setVoiceError("ההקלטה ארוכה מדי — נסה הקלטה קצרה יותר")
        return
      }
      const audioBase64 = await new Promise<string>((resolve, reject) => {
        const reader   = new FileReader()
        reader.onload  = () => resolve((reader.result as string).split(",")[1])
        reader.onerror = reject
        reader.readAsDataURL(blob)
      })
      await onAudioRef.current(audioBase64, baseMime, setVoiceError)
    } catch {
      setVoiceError("שגיאה בניתוח ההקלטה — נסה שוב")
    } finally {
      setVoiceState("idle")
    }
  }, [])

  const handleVoiceClick = useCallback(async () => {
    if (voiceState === "recording") {
      if (autoStopRef.current) clearTimeout(autoStopRef.current)
      mediaRecorderRef.current?.stop()
      setVoiceState("processing")
      return
    }
    if (voiceState !== "idle") return
    if (!navigator.mediaDevices?.getUserMedia) {
      setVoiceError(unsupportedMessage)
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      mediaStreamRef.current = stream
      const mimeType = getSupportedMimeType()
      const recorder = new MediaRecorder(stream, { mimeType })
      audioChunksRef.current = []
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data)
      }
      recorder.onstop = () => {
        mediaStreamRef.current?.getTracks().forEach((t) => t.stop())
        if (timerRef.current) clearInterval(timerRef.current)
        if (autoStopRef.current) clearTimeout(autoStopRef.current)
        processVoiceRecording(mimeType).catch(console.error)
      }
      mediaRecorderRef.current = recorder
      recorder.start()
      setVoiceState("recording")
      setVoiceTimer(0)
      timerRef.current = setInterval(() => setVoiceTimer((t) => t + 1), 1000)
      autoStopRef.current = setTimeout(() => {
        if (recorder.state === "recording") {
          recorder.stop()
          setVoiceState("processing")
        }
      }, MAX_RECORDING_SECS * 1000)
    } catch {
      setVoiceError("לא ניתן לגשת למיקרופון — בדוק הרשאות")
    }
  }, [voiceState, unsupportedMessage, processVoiceRecording])

  return { voiceState, voiceTimer, voiceError, setVoiceError, handleVoiceClick }
}
