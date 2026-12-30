"use client"

import { User, ChevronDown } from "lucide-react"
import { cn } from "@/lib/utils"
import { CARD } from "./settingsForm"
import { FieldLabel } from "./ui"
import type { SettingsForm, SetField } from "./settingsForm"

export default function ProfileSection({ form, set }: { form: SettingsForm; set: SetField }) {
  const { displayName, dietaryPreference } = form
  const setDisplayName = (v: string) => set("displayName", v)
  const setDietaryPreference = (v: string) => set("dietaryPreference", v)
  return (
    <section className={cn(CARD, "p-4 space-y-3")}>
      <h2 className="text-sm font-semibold flex items-center gap-2 text-gray-900">
        <User size={15} className="text-[#007AFF]" /> פרופיל אישי
      </h2>
      <div className="space-y-1.5">
        <FieldLabel>שם</FieldLabel>
        <input
          type="text"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          placeholder="הזן את שמך..."
          className="w-full bg-gray-50 border border-gray-200 rounded-2xl px-3 py-2.5 text-base text-gray-900 placeholder:text-gray-300 focus:outline-none focus:border-[#007AFF]"
        />
        <p className="text-[11px] text-gray-500">
          מוצג בדשבורד:{" "}
          <span className="text-[#007AFF]">שלום, {displayName.trim() || "ספורטאי"} 👋</span>
        </p>
      </div>

      <div className="space-y-1.5">
        <FieldLabel>העדפה תזונתית</FieldLabel>
        <div className="relative">
          <select
            value={dietaryPreference}
            onChange={(e) => setDietaryPreference(e.target.value)}
            className="w-full appearance-none bg-gray-50 border border-gray-200 rounded-2xl px-3 py-2.5 text-base text-gray-900 focus:outline-none focus:border-[#007AFF]"
          >
            <option value="vegetarian">צמחוני</option>
            <option value="vegan">טבעוני</option>
            <option value="pescatarian">פסקטריאני</option>
            <option value="omnivore">כל-אוכל</option>
          </select>
          <ChevronDown size={13} className="pointer-events-none absolute end-3 top-1/2 -translate-y-1/2 text-gray-400" />
        </div>
        <p className="text-[11px] text-gray-500">משמש להצעות ארוחה חכמות בדשבורד</p>
      </div>
    </section>
  )
}
