const DAY_MS = 24 * 60 * 60 * 1000
export const WAR_BONUS_DAYS = [
  { field: '2026 War Type Match Tuesday', key: 'typeMatchTuesdays', points: 1 },
  { field: '2026 War Fishing Friday', key: 'fishingFriday', points: 3 },
  { field: '2026 War Single Saturday', key: 'singleSaturdays', points: 6 },
  { field: '2026 War Safari Sunday', key: 'safariSunday', points: 10 },
]

const bonusDays = {
  0: 'safariSunday',
  2: 'typeMatchTuesdays',
  5: 'fishingFriday',
  6: 'singleSaturdays',
}

export function getCurrentBonusDays(now = new Date()) {
  const firstDay = Math.floor((now.getTime() - 12 * 60 * 60 * 1000) / DAY_MS)
  const lastDay = Math.floor((now.getTime() + 14 * 60 * 60 * 1000) / DAY_MS)
  const active = []

  for (let day = firstDay; day <= lastDay; day++) {
    const key = bonusDays[new Date(day * DAY_MS).getUTCDay()]
    if (key) active.push(key)
  }

  return active
}
