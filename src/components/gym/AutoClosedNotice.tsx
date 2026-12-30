"use client"

import { useEffect } from "react"
import { useGymStore } from "@/store/gymStore"
import { useToast } from "@/components/ui/Toast"

/** Shows "your forgotten workout was closed automatically" once, from any
 *  page. Mounted in the dashboard layout (inside ToastProvider). */
export default function AutoClosedNotice() {
  const notice = useGymStore((s) => s.autoClosedNotice)
  const clear = useGymStore((s) => s.clearAutoClosedNotice)
  const { showToast } = useToast()

  useEffect(() => {
    if (!notice) return
    showToast({
      title: "האימון נסגר אוטומטית",
      subtitle: `${notice.workoutName} — ${notice.setCount} סטים נשמרו`,
    })
    clear()
  }, [notice, clear, showToast])

  return null
}
