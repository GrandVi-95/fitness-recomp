"use client"

import { useState } from "react"
import { Mail, Send, CheckCircle2, XCircle } from "lucide-react"
import { cn } from "@/lib/utils"
import { apiJson, errorMessage } from "@/lib/apiFetch"
import { CARD } from "./settingsForm"
import { Toggle } from "./ui"
import type { SettingsForm, SetField } from "./settingsForm"

export default function ReportSection({ form, set }: { form: SettingsForm; set: SetField }) {
  const { reportEnabled, reportEmail } = form
  const setReportEnabled = (v: boolean) => set("reportEnabled", v)
  const setReportEmail = (v: string) => set("reportEmail", v)
  const [sendingTest, setSendingTest] = useState(false)
  const [testResult, setTestResult]   = useState<"success" | "error" | null>(null)
  const [testError, setTestError]     = useState<string | null>(null)

  const handleSendTestEmail = async () => {
    setSendingTest(true)
    setTestResult(null)
    setTestError(null)
    try {
      await apiJson("/api/cron/weekly-report", "POST", { test: true })
      setTestResult("success")
      setTimeout(() => setTestResult(null), 5000)
    } catch (e) {
      setTestResult("error")
      setTestError(errorMessage(e))
    } finally {
      setSendingTest(false)
    }
  }

  return (
    <section className={cn(CARD, "p-4 space-y-4")}>
      <h2 className="text-sm font-semibold flex items-center gap-2 text-gray-900">
        <Mail size={15} className="text-teal-500" /> דוחות שבועיים
      </h2>

      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-900">שלח דוח אימייל שבועי</p>
          <p className="text-[11px] text-gray-500">כל יום ראשון — ניתוח חלבון, סוכר וימי אימון</p>
        </div>
        <Toggle enabled={reportEnabled} onChange={setReportEnabled} label="דוח אימייל שבועי" />
      </div>

      <div className="space-y-1.5">
        <label className="text-xs text-gray-400">כתובת אימייל לדוח</label>
        <input
          type="email"
          value={reportEmail}
          onChange={(e) => setReportEmail(e.target.value)}
          placeholder="your@email.com"
          dir="ltr"
          className="w-full bg-gray-50 border border-gray-200 rounded-2xl px-3 py-2.5 text-base text-gray-900 placeholder:text-gray-300 focus:outline-none focus:border-teal-500"
        />
        <p className="text-[11px] text-gray-300">
          ריק = יוצא מה-REPORT_EMAIL ב-.env.local
        </p>
      </div>

      {/* Send Test Email button */}
      <button
        onClick={handleSendTestEmail}
        disabled={sendingTest}
        className={cn(
          "w-full flex items-center justify-center gap-2 rounded-full py-2.5 text-sm font-semibold active:scale-95 transition",
          testResult === "success"
            ? "bg-teal-50 border border-teal-200 text-teal-600"
            : testResult === "error"
            ? "bg-red-50 border border-red-100 text-[#FF3B30]"
            : "bg-gray-100 hover:bg-gray-200 text-gray-500 disabled:opacity-50",
        )}
      >
        {sendingTest ? (
          <><span className="animate-spin text-base leading-none">◌</span> שולח…</>
        ) : testResult === "success" ? (
          <><CheckCircle2 size={15} /> נשלח בהצלחה!</>
        ) : testResult === "error" ? (
          <><XCircle size={15} /> {testError ?? "שגיאה בשליחה"}</>
        ) : (
          <><Send size={14} /> שלח אימייל בדיקה עכשיו</>
        )}
      </button>
      <p className="text-[11px] text-gray-300 text-center -mt-1">
        שולח את ניתוח השבוע הנוכחי מיידית
      </p>
    </section>
  )
}
