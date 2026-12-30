"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Lock, LogOut } from "lucide-react"
import { cn } from "@/lib/utils"
import { apiFetch, errorMessage } from "@/lib/apiFetch"
import { useToast } from "@/components/ui/Toast"
import { CARD } from "./settingsForm"

export default function SecuritySection() {
  const router = useRouter()
  const { showToast } = useToast()
  const [loggingOut, setLoggingOut] = useState(false)

  const handleLogout = async () => {
    setLoggingOut(true)
    try {
      await apiFetch("/api/auth/logout", { method: "POST" })
      router.replace("/login")
    } catch (e) {
      setLoggingOut(false)
      showToast({ title: "ההתנתקות נכשלה", subtitle: errorMessage(e), variant: "error" })
    }
  }

  return (
    <section className={cn(CARD, "p-4 space-y-3")}>
      <h2 className="text-sm font-semibold flex items-center gap-2 text-gray-900">
        <Lock size={15} className="text-[#007AFF]" /> אבטחה
      </h2>

      <div className="bg-gray-50 rounded-2xl px-4 py-3 space-y-1.5">
        <p className="text-sm font-medium text-gray-900">שינוי סיסמת כניסה</p>
        <p className="text-xs text-gray-400 leading-relaxed">
          הסיסמה מנוהלת דרך משתנה הסביבה{" "}
          <code className="bg-gray-100 text-[#007AFF] px-1 py-0.5 rounded text-[11px]">
            APP_MASTER_PASSWORD
          </code>{" "}
          בהגדרות Vercel. לשינוי — עדכן את הערך שם ופרוס מחדש.
        </p>
      </div>

      <button
        onClick={handleLogout}
        disabled={loggingOut}
        className="flex items-center gap-2 text-gray-400 hover:text-gray-900 text-sm transition-colors py-1"
      >
        <LogOut size={15} /> התנתק
      </button>
    </section>
  )
}
