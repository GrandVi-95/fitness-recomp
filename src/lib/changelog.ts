export interface ChangelogEntry {
  version: string
  description: string
}

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: "v1.23.0",
    description:
      "Feat: Machine-aware weight suggestions and auto-closing forgotten workouts. The app learns each machine's weight step from the weights you've logged (e.g. 5, 4.5 or 7 kg) and suggests only weights that machine has; set it yourself with 'קפיצת משקל · שנה' on the exercise card, and the ± buttons follow it. When the next jump is big (over 15%), it asks for up to 2 extra reps first. A workout left open (3 h with no sets, or past midnight) is closed automatically at its last set — on app open and nightly — with a one-time notice; empty sessions are removed.",
  },
  {
    version: "v1.22.0",
    description:
      "Review fixes: Settings can no longer overwrite your profile with defaults after a failed load; phone photos are shrunk before upload; progress-photo delete is visible and confirmed; failed food edits/deletes roll back; retries no longer duplicate products or plans; offline sets sync from any page with their real time. Macro paste reads 1,250 and 12,5 correctly; rep gains above 12 count as progress; one capped protein formula everywhere; rest-day fat keeps its floor. Clearer AI errors, current Gemini models, beep + screen-awake rest timer, Keychain-friendly login, 16px inputs.",
  },
  {
    version: "v1.21.3",
    description:
      "Fix: Postponing an exercise (machine taken) only moved the progress bar while the same exercise stayed on screen. New 'דחה תרגיל' button (and the down arrow) now brings up the next exercise; postponed exercises queue up and return in order right after it, and postponing twice skips ahead instead of bouncing between two busy machines.",
  },
  {
    version: "v1.21.2",
    description:
      "Fix: Hebrew on the how-to pictures was still drawn letter-reversed on iPhone. The app-wide tight letter-spacing made Safari lay out the picture text letter by letter and skip right-to-left ordering; the pictures now reset letter-spacing.",
  },
  {
    version: "v1.21.1",
    description:
      "Fix: Text on the how-to pictures rendered mirrored or misplaced in the RTL app (muscle tag pushed out of its pill, captions reordered, especially on iPhone). Pictures now lay out text left-to-right internally so every Hebrew label reads correctly in all browsers.",
  },
  {
    version: "v1.21.0",
    description:
      "Feat: How-to pictures — every gym and home exercise now shows a start → finish pictogram on the workout screen, with the target muscle in orange and the key form cues (in Hebrew) drawn inside the picture. Supersets show both exercises; the card can be collapsed and stays collapsed.",
  },
  {
    version: "v1.20.0",
    description:
      "Feat: Known-product chips — add a saved product (scanned label, recipe or protein powder) to a free-text or photo meal with its exact values, by portion, grams or % of the package. The app suggests saved products it recognises in your text or photo, removes them from what the AI estimates, and logs everything as one meal.",
  },
  {
    version: "v1.19.1",
    description:
      "Fix: AI logging failed whenever the primary Gemini model was busy, because the fallback models (2.5 Flash/Pro) were retired by Google and returned 404. Fallbacks are now gemini-3.8-flash and gemini-3.5-flash-lite, and a busy AI shows a clear 'try again / use Quick Add' message instead of a generic error.",
  },
  {
    version: "v1.19.0",
    description:
      "Feat: Planned meals — add tonight's dinner as 'planned' in Quick Add to see an end-of-day projection (eaten + planned vs target) and how much room is left. Planned meals never count as eaten until confirmed with ✓, expire with the day, and the Smart Meal suggester now fills only the gap left after the plan.",
  },
  {
    version: "v1.18.0",
    description:
      "Feat: Quick Add — log a meal by name and macros, or paste a ChatGPT answer (structured MACROS line, free text, Hebrew/English, tables) to fill the form automatically. Blank sugar/fiber/saturated fat stay unknown, an Atwater check flags inconsistent numbers, and a meal can be saved as a favorite.",
  },
  {
    version: "v1.17.0",
    description:
      "Review fixes: goal-aware coaching (lean gain / recomp / fat loss) with weekly-balanced training/rest days, strength-based check-ins with adherence and data-quality gates, DST-correct Israel dates, signed expiring sessions, encrypted AI keys, preserved workout history, idempotent set logging, validated AI nutrition output, corrected food data and fat-free-mass labels.",
  },
  {
    version: "v1.16.0",
    description:
      "Feat: Smart Meal suggestions now include a full recipe (prep time + step-by-step guide), and any ingredient can be removed as unavailable — the meal, macros and recipe are recalculated without it.",
  },
  {
    version: "v1.15.10",
    description:
      "Fix: Implemented 'Clean Slate' logic for Creatine Calibration to prevent retroactive calorie cuts when the calibration toggle is turned off.",
  },
  {
    version: "v1.15.9",
    description:
      "Feat: Added Creatine Calibration toggle in settings to protect macro targets from false-positive algorithmic cuts during water retention phases.",
  },
  {
    version: "v1.15.8",
    description:
      "Performance: Added a Cupertino-style loading.tsx skeleton and Suspense boundaries to fix blocked/delayed client-side routing to the Dashboard.",
  },
  {
    version: "v1.15.7",
    description:
      "Fix: Pushed Bottom Nav buttons inward (anti-bezel padding) to bypass iOS physical edge gesture interception, and expanded their vertical hit targets.",
  },
  {
    version: "v1.15.6",
    description:
      "Fix: Resolved unclickable outer buttons on the mobile bottom navigation by adjusting safe-area padding and z-index. Removed the Recovery tab for a cleaner, 5-button layout.",
  },
  {
    version: "v1.15.5",
    description:
      "Feat: Added transparent engine indicators to the Dashboard and reactive toast notifications for automatic macro recalculations.",
  },
  {
    version: "v1.15.3",
    description:
      "UI/Feat: Enforced global Cupertino light-theme sweep across all remaining pages. Introduced Smart Protein Shake Builder with label saving and liquid mixing.",
  },
  {
    version: "v1.15.2",
    description:
      "UI Fix: Swept the app to remove leftover dark mode components (specifically on the Workouts page) and aligned all cards and buttons with the new light Cupertino aesthetic.",
  },
  {
    version: "v1.15.1",
    description:
      "UI Overhaul: Forced true Cupertino aesthetic with backdrop-blurs, bento-style extreme rounded cards, soft shadows, and pill-shaped buttons.",
  },
  {
    version: "v1.15.0",
    description:
      "Feat: Complete Apple-inspired minimalist UI overhaul and introduced algorithm-pausing Vacation Mode for relaxed tracking.",
  },
  {
    version: "v1.14.1",
    description:
      "Feat: Added optional waist measurement field to the daily metrics log and explicitly seeded FitRoom A/B/C zero-axial-loading templates.",
  },
  {
    version: "v1.14.0",
    description:
      "Deployed Lean Gain Engine (TDEE * 1.05), adaptive Protein Green Zones, and persistent offset-based Check-In feedback loop.",
  },
  {
    version: "v1.13.3",
    description:
      "UX Fix: Added an explicit 'Upload/Camera' button inside the Label Scanner modal to support mobile device workflows (camera/gallery integration).",
  },
  {
    version: "v1.13.2",
    description:
      "UX Fix: Added an intermediary dropzone modal for the Label Scanner to properly support clipboard pasting without instantly opening the OS file picker.",
  },
  {
    version: "v1.13.1",
    description:
      "Fix & Feature: Resolved instant-save bug on unit input, added single-item weight option, and implemented clipboard paste support for the Label Scanner.",
  },
  {
    version: "v1.13.0",
    description:
      "Fix: Forced granular item separation in AI parsing and improved image scale calibration, leveraging the Label Scanner for branded items.",
  },
  {
    version: "v1.12.0",
    description:
      "Refactor: Redesigned Super-Set UI into a unified dual-input card for better workout flow, and added a visual link toggle in the workout editor.",
  },
  {
    version: "v1.11.0",
    description:
      "Feature: Updated Gym and Home A/B/C programs to the new Hypertrophy split and introduced visual Super-Set grouping logic for linked exercises.",
  },
  {
    version: "v1.10.0",
    description:
      "Feature: Introduced AI Nudging with dynamic, vegetarian-friendly protein insights for logged meals.",
  },
  {
    version: "v1.9.1",
    description:
      "Fix: Unlocked exercise reordering to allow moving the first exercise down when gym equipment is unavailable.",
  },
  {
    version: "v1.9.0",
    description:
      "Feature: Implemented Home vs. Gym workout environments with completely isolated data tracking and dynamic metric fields for bodyweight/isometric exercises.",
  },
  {
    version: "v1.8.1",
    description:
      "Feature Refinement: Integrated Label Scanner with saved recipes and added unit-based portioning capabilities.",
  },
  {
    version: "v1.8.0",
    description:
      "Feature: Launched Phase 8 Multimodal Nutrition Label Scanner with automated OCR macro extraction and flexible portion-logging.",
  },
  {
    version: "v1.7.0",
    description:
      "Audit Phase 7: Fixed API-key-in-URL leak and missing retry in NLP route, added partial-failure recovery to multi-meal logging, eliminated rest-day target flash, hardened direct-log input validation, and rebalanced rest-day macro cycling (fat/carb split), vegetarian protein target (2.5g/kg), and rest-day sugar ceiling.",
  },
  {
    version: "v1.6.4",
    description:
      "Critical: Eliminated hardcoded deprecated model array in nutrition log route, linked to verified core shared models, and finalized editable cards, rest-day cycling, and quick-coffee logger.",
  },
  {
    version: "v1.6.3",
    description:
      "Feature: Added Quick-Log Coffee Milk button with customizable volume and pre-configured Tnuva/Oatly Barista presets.",
  },
  {
    version: "v1.6.2",
    description:
      "Feature: Implemented Rest Day Macro Cycling toggle with automated carb and calorie reduction for non-training recovery days.",
  },
  {
    version: "v1.6.1",
    description:
      "Feature: Added inline editing to AI review cards before logging.",
  },
  {
    version: "v1.6.0",
    description:
      "Feature: Upgraded primary core AI engine to verified gemini-3.5-flash with a clean production fallback chain (2.5-flash/2.5-pro) to ensure zero-latency processing for voice, image, and recipe logging.",
  },
  {
    version: "v1.5.5",
    description:
      "Emergency fix: Stripped all deprecated/404ing models from fallback array and restricted core to stabilized gemini-2.5 architecture with aggressive 503 retry backoff.",
  },
  {
    version: "v1.5.4",
    description:
      "Audit Phase 5.4: Stabilized 503 retry mechanics on the primary gemini-2.5-flash model while keeping the known-working production model array intact.",
  },
  {
    version: "v1.5.2",
    description:
      "Forced native JSON response mode and expanded token limits for recipe analyzer to prevent truncated payloads.",
  },
  {
    version: "v1.5.1",
    description:
      "Fixed JSON parsing vulnerability for recipe analysis by enforcing strict string escaping and adding pre-parse sanitation.",
  },
  {
    version: "v1.5.0",
    description:
      "Feature: Added Recipe Builder and Leftover Logger with fractional serving options and 25% default portion shortcuts.",
  },
  {
    version: "v1.4.0",
    description:
      "Feature: Added multimodal voice-to-meal logging using Gemini audio analysis for seamless single-sentence daily tracking.",
  },
  {
    version: "v1.3.4",
    description:
      "Fixed Vercel build crash by separating pure nutrition utilities from server-side database logic.",
  },
  {
    version: "v1.3.3",
    description:
      "Audit Phase 3: Refined macro logic (protein floor, adjusted total sugar limit), added offline resync queue for the gym, and secured image payload endpoints.",
  },
  {
    version: "v1.3.2",
    description:
      "Audit Phase 2: Unified AI routes, optimized gym render performance, and enabled static hold data logging.",
  },
  {
    version: "v1.3.1",
    description:
      "Audit Phase 1: Fixed macro math synchronization, Enter-key double-log bug, and activated AI sugar tracking.",
  },
  {
    version: "v1.3.0",
    description:
      "Feature: Added in-workout timer for static holds and dynamic exercise reordering.",
  },
  {
    version: "v1.2.4",
    description:
      "Fixed Vercel Cron not firing by adding GET handler to weekly-report route.",
  },
  {
    version: "v1.2.3",
    description:
      "Fixed truncated JSON in image analyzer by setting maxOutputTokens to 8192.",
  },
  {
    version: "v1.2.2",
    description:
      "Fixed image analyzer crashes by adding automatic 503/429 retry logic.",
  },
  {
    version: "v1.2.1",
    description:
      "Refactored camera scanner to Meal Logger and added Sugar meter to the Nutrition page.",
  },
  {
    version: "v1.2.0",
    description:
      "Feature: Secure image-based meal recognition with transient in-memory processing.",
  },
  {
    version: "v1.1.9",
    description:
      "Flattened JSON schema to resolve infinite generation loops.",
  },
  {
    version: "v1.1.8",
    description:
      "Added Graceful Failure mode and macro-violation warnings for impossible constraints.",
  },
  {
    version: "v1.1.7",
    description:
      "Fixed AI hallucination loops via temperature reduction and robust markdown stripping.",
  },
  {
    version: "v1.1.6",
    description:
      "Fixed Gemini infinite generation loop by removing JSON mime-type constraint and adding macro failsafes.",
  },
  {
    version: "v1.1.5",
    description:
      "Added verbose logging for Gemini API payload to diagnose MAX_TOKENS truncation.",
  },
  {
    version: "v1.1.4",
    description:
      "Raised AI token ceiling to 8192 across all providers (Gemini maxOutputTokens, OpenAI/Anthropic max_tokens) to eliminate JSON truncation.",
  },
  {
    version: "v1.1.3",
    description:
      "Forced maxTokens override in backend to fix JSON truncation (token limits hardcoded at 4096 per provider, no client override path).",
  },
  {
    version: "v1.1.2",
    description:
      "Expanded AI token limit for JSON generation to 4096 across all providers to fix silent failures.",
  },
  {
    version: "v1.1.1",
    description:
      "תיקון: הגדלת מגבלת הטוקנים ל-4096 בכל ספקי ה-AI למניעת קטיעת JSON בהצעות ארוחה.",
  },
  {
    version: "v1.1.0",
    description:
      "הוספת מדד סוכר, ווידג'ט התמדה שבועי, ודוחות אימייל שבועיים. שיפור מנוע ה-AI להצעות ארוחה חכמות.",
  },
  {
    version: "v1.0.0",
    description:
      "גרסת השקה: מעקב תזונה, אימוני A/B וניהול התקדמות (Progressive Overload).",
  },
]

export const APP_VERSION = "v1.23.0"
