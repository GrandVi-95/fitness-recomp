import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { HOME_WORKOUTS } from "@/lib/homeWorkouts"
import { APP_TIME_ZONE } from "@/lib/time"

import { DEMO_USER_ID } from "@/lib/constants"
import { autoCloseStaleSessionsSafe } from "@/lib/gym-server"

/**
 * One-time lazy seed: if the active plan has NEVER had a home workout (live
 * or archived), create the three home alternatives (A/B/C) with their own
 * dedicated Exercise rows. Exercises upsert by unique name.
 *
 * Seeded once per plan, not "whenever a dayLabel is missing": a home workout
 * the user removed in the plan editor must stay removed. The editor's PUT
 * archives removed home workouts (never hard-deletes them), so an archived
 * row remains as the "already seeded" marker.
 *
 * Concurrency-safe: runs in one transaction that first takes a per-plan
 * advisory lock, then RE-CHECKS inside the lock — two concurrent GETs can't
 * both seed.
 */
async function ensureHomeWorkouts(planId: string, hasLiveHomeWorkout: boolean) {
  // Cheap pre-checks outside the lock — the common case is "nothing to do".
  if (hasLiveHomeWorkout) return false
  if (await db.workout.count({ where: { planId, environment: "home" } }) > 0) return false

  return db.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${planId}))`

      const everHadHome = await tx.workout.count({ where: { planId, environment: "home" } })
      if (everHadHome > 0) return false
      const missing = HOME_WORKOUTS

      // Base new home workouts' order after the current maximum
      const maxOrder = await tx.workout.aggregate({
        where: { planId },
        _max: { order: true },
      })
      let order = (maxOrder._max.order ?? 0) + 1

      for (const template of missing) {
        const exerciseIds: string[] = []
        for (const ex of template.exercises) {
          const row = await tx.exercise.upsert({
            where:  { name: ex.name },
            create: {
              name:             ex.name,
              primaryMuscle:    ex.primaryMuscle,
              secondaryMuscles: JSON.stringify(ex.secondaryMuscles ?? []),
              equipment:        ex.equipment,
              trackingType:     ex.trackingType,
              isCompound:       ex.isCompound,
            },
            // Keep tracking metadata in sync if the template evolves
            update: { trackingType: ex.trackingType, equipment: ex.equipment },
          })
          exerciseIds.push(row.id)
        }

        await tx.workout.create({
          data: {
            planId,
            name:         template.name,
            dayLabel:     template.dayLabel,
            order:        order++,
            environment:  "home",
            muscleGroups: JSON.stringify(template.muscleGroups),
            exercises: {
              create: template.exercises.map((ex, i) => ({
                exerciseId:  exerciseIds[i],
                order:       i + 1,
                targetSets:  ex.targetSets,
                targetReps:  ex.targetReps,
                restSeconds: ex.restSeconds,
                superSetId:  ex.superSetId,
              })),
            },
          },
        })
      }
      return true
    },
    { timeout: 20_000, maxWait: 10_000 },
  )
}

// Archived plans/workouts are history-only — never offered as "next workout".
const planInclude = {
  workouts: {
    where: { archivedAt: null },
    orderBy: { order: "asc" as const },
    include: {
      exercises: { select: { id: true } },
      sessions: {
        where: { userId: DEMO_USER_ID, completedAt: { not: null } },
        orderBy: { completedAt: "desc" as const },
        take: 1,
        select: { completedAt: true, durationMins: true },
      },
    },
  },
}

/** GET /api/gym/workouts
 * Returns the user's active workout plan with each day + last session info.
 * Each workout carries its `environment` ("gym" | "home") so the client
 * toggle can filter without a second request.
 */
export async function GET() {
  try {
    await autoCloseStaleSessionsSafe(DEMO_USER_ID)
    let plan = await db.workoutPlan.findFirst({
      where: { userId: DEMO_USER_ID, isActive: true, archivedAt: null },
      include: planInclude,
    })

    if (!plan) {
      return NextResponse.json({ workouts: [], planName: null })
    }

    // Lazy-seed home alternatives once per plan, then re-fetch to include them
    const seeded = await ensureHomeWorkouts(
      plan.id,
      plan.workouts.some((w) => w.environment === "home"),
    )
    if (seeded) {
      plan = await db.workoutPlan.findFirst({
        where: { id: plan.id },
        include: planInclude,
      })
      if (!plan) return NextResponse.json({ workouts: [], planName: null })
    }

    const workouts = plan.workouts.map((w) => {
      let muscleGroups: string[] = []
      try {
        muscleGroups = JSON.parse(w.muscleGroups)
      } catch {}

      const lastSession = w.sessions[0] ?? null

      return {
        id: w.id,
        name: w.name,
        dayLabel: w.dayLabel,
        environment: w.environment,
        muscleGroups,
        exerciseCount: w.exercises.length,
        lastSession: lastSession
          ? {
              date: lastSession.completedAt!.toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                timeZone: APP_TIME_ZONE,
              }),
              durationMins: lastSession.durationMins,
            }
          : null,
      }
    })

    return NextResponse.json({ workouts, planName: plan.name })
  } catch (err) {
    console.error("[GET /api/gym/workouts]", err)
    return NextResponse.json({ error: "Failed to load workouts" }, { status: 500 })
  }
}
