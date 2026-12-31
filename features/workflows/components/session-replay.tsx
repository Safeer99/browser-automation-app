"use client"

import { useEffect, useRef, useState } from "react"
import Hls from "hls.js"

import { Spinner } from "@/components/ui/spinner"
import { cn } from "@/lib/utils"

const POLL_INTERVAL_MS = 2000
const MAX_NOT_FOUND_ATTEMPTS = 15

interface SessionReplayProps {
  sessionId: string
  className?: string
}

export function SessionReplay({ sessionId, className }: SessionReplayProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [state, setState] = useState<{
    sessionId: string
    playlistUrl: string | null
    error: string | null
  }>({ sessionId, playlistUrl: null, error: null })

  const playlistUrl = state.sessionId === sessionId ? state.playlistUrl : null
  const error = state.sessionId === sessionId ? state.error : null

  const replayUrl = `/api/replays/${encodeURIComponent(sessionId)}`

  useEffect(() => {
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const controller = new AbortController()
    let notFoundAttempts = 0

    const poll = async () => {
      try {
        const res = await fetch(replayUrl, {
          signal: controller.signal,
          cache: "no-store",
        })

        if (cancelled) return

        if (res.status === 200) {
          const m3u8 = await res.text()
          if (cancelled) return
          const blob = new Blob([m3u8], {
            type: "application/vnd.apple.mpegurl",
          })
          setState({
            sessionId,
            playlistUrl: URL.createObjectURL(blob),
            error: null,
          })
          return
        }

        if (
          res.status === 202 ||
          (res.status === 404 && notFoundAttempts < MAX_NOT_FOUND_ATTEMPTS)
        ) {
          if (res.status === 404) notFoundAttempts += 1
          timer = setTimeout(poll, POLL_INTERVAL_MS)
          return
        }

        const message = await res.text()
        if (!cancelled) {
          setState({
            sessionId,
            playlistUrl: null,
            error: message || `Failed to load replay (${res.status})`,
          })
        }
      } catch (err) {
        if (cancelled) return
        if (err instanceof DOMException && err.name === "AbortError") return
        setState({
          sessionId,
          playlistUrl: null,
          error: err instanceof Error ? err.message : "Failed to load replay",
        })
      }
    }

    poll()

    return () => {
      cancelled = true
      controller.abort()
      if (timer) clearTimeout(timer)
    }
  }, [replayUrl, sessionId])

  useEffect(() => {
    if (!playlistUrl) return

    const video = videoRef.current
    if (!video) return

    let cancelled = false
    let hls: Hls | undefined

    if (Hls.isSupported()) {
      hls = new Hls()
      hls.loadSource(playlistUrl)
      hls.attachMedia(video)
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal && !cancelled) {
          setState({
            sessionId,
            playlistUrl: null,
            error: "Failed to play session replay",
          })
        }
      })
    } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = replayUrl
    } else {
      queueMicrotask(() => {
        if (!cancelled) {
          setState({
            sessionId,
            playlistUrl: null,
            error: "HLS playback is not supported in this browser",
          })
        }
      })
    }

    return () => {
      cancelled = true
      hls?.destroy()
      URL.revokeObjectURL(playlistUrl)
    }
  }, [playlistUrl, replayUrl, sessionId])

  if (error) {
    return (
      <div
        className={cn(
          "flex size-full items-center justify-center p-4 text-xs text-destructive",
          className
        )}
      >
        {error}
      </div>
    )
  }

  if (!playlistUrl) {
    return (
      <div
        className={cn(
          "flex size-full items-center justify-center gap-2 p-4 text-xs text-muted-foreground",
          className
        )}
      >
        <Spinner className="size-3.5" />
        <span>Preparing session replay...</span>
      </div>
    )
  }

  return (
    <video
      ref={videoRef}
      controls
      playsInline
      className={cn("size-full bg-black object-contain", className)}
    />
  )
}
