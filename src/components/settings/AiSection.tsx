"use client"

import { Bot, Key, ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"
import { CARD, AI_PROVIDERS, type SettingsData } from "./settingsForm"
import { FieldLabel } from "./ui"
import type { SettingsForm, SetField } from "./settingsForm"

export default function AiSection({ form, set, data }: { form: SettingsForm; set: SetField; data: SettingsData }) {
  const { aiProvider, apiKey } = form
  const setAiProvider = (v: string) => set("aiProvider", v)
  const setApiKey = (v: string) => set("apiKey", v)
  return (
    <section className={cn(CARD, "p-4 space-y-4")}>
      <h2 className="text-sm font-semibold flex items-center gap-2 text-gray-900">
        <Bot size={15} className="text-[#007AFF]" /> ספק בינה מלאכותית
      </h2>

      <div className="space-y-1.5">
        <FieldLabel>ספק NLP לרישום תזונה</FieldLabel>
        <div className="relative">
          <select
            value={aiProvider}
            onChange={(e) => setAiProvider(e.target.value)}
            className="w-full appearance-none bg-gray-50 border border-gray-200 rounded-2xl px-3 py-2.5 text-base text-gray-900 focus:outline-none focus:border-[#007AFF]"
          >
            {AI_PROVIDERS.map((p) => (
              <option key={p.value} value={p.value}>{p.label}</option>
            ))}
          </select>
          <ChevronDown size={14} className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-gray-400" />
        </div>
      </div>

      <div className="space-y-1.5">
        <FieldLabel>
          <span className="flex items-center gap-1.5">
            <Key size={11} />
            {data.aiApiKeySet ? "החלפת מפתח API" : "מפתח API"}
            <span className="text-gray-300">(יישמר באופן מקומי)</span>
          </span>
        </FieldLabel>
        <input
          type="password"
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          placeholder={data.aiApiKeySet ? "••••••••  (שמור)" : "sk-..."}
          className="w-full bg-gray-50 border border-gray-200 rounded-2xl px-3 py-2.5 text-base text-gray-900 placeholder:text-gray-300 focus:outline-none focus:border-[#007AFF]"
        />
        {aiProvider === "anthropic" && !data.aiApiKeySet && (
          <p className="text-[11px] text-gray-500">
            ברירת המחדל: מפתח ה-ANTHROPIC_API_KEY מקובץ .env
          </p>
        )}
      </div>
    </section>
  )
}
