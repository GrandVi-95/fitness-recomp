"use client"

import { useEffect } from "react"
import { installPendingSetSync } from "@/store/gymStore"

/**
 * Keeps the offline gym-set queue flushing (on `online` / app becoming
 * visible) from anywhere in the app. Mount once high in the tree (e.g. the
 * dashboard layout) so queued sets sync even when the gym page isn't open.
 * Idempotent — the listeners are installed only once per page load.
 */
export function usePendingSetSync(): void {
  useEffect(() => {
    installPendingSetSync()
  }, [])
}
