import type { StreakState } from "./types";

/**
 * Converts a UTC timestamp into a YYYY-MM-DD local calendar day string
 * using the user's tz_offset (hours from UTC, e.g. +3 for East Africa Time).
 */
export function localDayKey(isoOrDate: string | Date, tzOffsetHours: number): string {
  const date = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  const shiftedMs = date.getTime() + tzOffsetHours * 3_600_000;
  return new Date(shiftedMs).toISOString().slice(0, 10);
}

function dayNumber(dayKey: string): number {
  const [y, m, d] = dayKey.split("-").map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

/**
 * PRD v2.0 §4.4 Streak ("watering") calculation:
 * - One watering per local calendar day = first story of that day.
 * - Missed 1 day: grace (nudge, streak preserved).
 * - Missed 2 days: leaves turn yellow/dry (`is_dry = true`).
 * - Missed 3+ days: streak resets to 0 (dry remains until 3 consecutive waterings restore).
 * - Three consecutive waterings restore dry leaves.
 */
export function computeStreak(
  storyTimestamps: string[],
  now: Date,
  tzOffsetHours: number,
): StreakState {
  const todayKey = localDayKey(now, tzOffsetHours);
  const todayNum = dayNumber(todayKey);

  const uniqueDays = [...new Set(storyTimestamps.map((ts) => localDayKey(ts, tzOffsetHours)))]
    .map((key) => ({ key, num: dayNumber(key) }))
    .filter((entry) => entry.num <= todayNum)
    .sort((a, b) => a.num - b.num);

  if (uniqueDays.length === 0) {
    return {
      current: 0,
      longest: 0,
      watered_today: false,
      missed_days: 0,
      is_dry: false,
      consecutive_restore_days: 0,
      last_watered_day: null,
    };
  }

  let streak = 0;
  let longest = 0;
  let isDry = false;
  let restoreDays = 0;
  let prevNum: number | null = null;

  for (const entry of uniqueDays) {
    if (prevNum === null) {
      streak = 1;
      restoreDays = 1;
    } else {
      const gapDays = entry.num - prevNum - 1;
      if (gapDays === 0) {
        streak += 1;
        if (isDry) {
          restoreDays += 1;
          if (restoreDays >= 3) {
            isDry = false;
          }
        }
      } else if (gapDays === 1) {
        // Missed 1 day: grace period keeps streak alive
        streak += 1;
        restoreDays = isDry ? 1 : 0;
      } else if (gapDays === 2) {
        // Missed 2 days: dry leaves triggered, streak continues only after restore
        isDry = true;
        streak += 1;
        restoreDays = 1;
      } else {
        // Missed 3+ days: streak resets to 0 then starts at 1 on this watering
        isDry = true;
        streak = 1;
        restoreDays = 1;
      }
    }
    longest = Math.max(longest, streak);
    prevNum = entry.num;
  }

  const last = uniqueDays[uniqueDays.length - 1];
  const wateredToday = last.num === todayNum;
  const missedSinceLast = Math.max(0, todayNum - last.num - 1);

  let current = streak;
  let finalDry = isDry;

  if (missedSinceLast >= 3) {
    current = 0;
    finalDry = true;
  } else if (missedSinceLast === 2) {
    finalDry = true;
  }

  return {
    current,
    longest,
    watered_today: wateredToday,
    missed_days: missedSinceLast,
    is_dry: finalDry,
    consecutive_restore_days: finalDry ? restoreDays : 0,
    last_watered_day: last.key,
  };
}
