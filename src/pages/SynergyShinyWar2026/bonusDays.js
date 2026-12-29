const DAY_MS = 24 * 60 * 60 * 1000
const OFFSET_MS = 6 * 60 * 60 * 1000
export const WAR_BONUS_DAYS = [
  { field: '2026 War Type Match Tuesday', key: 'typeMatchTuesdays', points: 2, weekday: 2 },
  { field: '2026 War Fishing Friday', key: 'fishingFriday', points: 3, weekday: 5 },
  { field: '2026 War Single Saturday', key: 'singleSaturdays', points: 6, weekday: 6 },
  { field: '2026 War Safari Sunday', key: 'safariSunday', points: 10, weekday: 0 },
]

const bonusDays = Object.fromEntries(WAR_BONUS_DAYS.map(({ weekday, key }) => [weekday, key]))

export function getTypeMatchTuesdayWeek(weeks, now = new Date()) {
  const time = now.getTime()
  return weeks.find(({ date }) => time < Date.parse(`${date}T00:00:00Z`) + DAY_MS + OFFSET_MS)
    || weeks[weeks.length - 1]
}

export function getCurrentBonusDays(now = new Date()) {
  const firstDay = Math.floor((now.getTime() - OFFSET_MS) / DAY_MS)
  const lastDay = Math.floor((now.getTime() + OFFSET_MS) / DAY_MS)
  const active = []

  for (let day = firstDay; day <= lastDay; day++) {
    const key = bonusDays[new Date(day * DAY_MS).getUTCDay()]
    if (key) active.push(key)
  }

  return active
}

export function getBonusDayTimers(now = new Date()) {
  const time = now.getTime()
  const today = Math.floor(time / DAY_MS)
  const weekday = new Date(today * DAY_MS).getUTCDay()

  return WAR_BONUS_DAYS.map(bonus => {
    let day = today + ((bonus.weekday - weekday + 7) % 7)
    if (day * DAY_MS - OFFSET_MS > time && (day - 7) * DAY_MS + DAY_MS + OFFSET_MS > time) {
      day -= 7
    }
    let start = day * DAY_MS - OFFSET_MS
    let end = day * DAY_MS + DAY_MS + OFFSET_MS
    if (time >= end) {
      start += 7 * DAY_MS
      end += 7 * DAY_MS
    }
    const active = time >= start
    return { key: bonus.key, active, remaining: (active ? end : start) - time }
  }).sort((a, b) => Number(b.active) - Number(a.active) || a.remaining - b.remaining)
}
