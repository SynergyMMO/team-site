export function getMostInWeek(shinyEntries) {
  if (shinyEntries.length === 0) return { count: 0, pokemons: [], range: null }

  const datesWithShinies = shinyEntries
    .filter((shiny) => shiny.date_caught)
    .map((shiny) => ({
      date: new Date(shiny.date_caught),
      pokemon: shiny.Pokemon,
    }))
    .filter((entry) => !Number.isNaN(entry.date.getTime()))
    .sort((a, b) => a.date - b.date)

  if (datesWithShinies.length === 0) return { count: 0, pokemons: [], range: null }

  let maxInWeek = 0
  let maxWeekPokemons = []
  let maxWeekRange = null

  for (let i = 0; i < datesWithShinies.length; i++) {
    const weekStart = datesWithShinies[i].date
    const weekEnd = new Date(weekStart.getTime() + 7 * 24 * 60 * 60 * 1000)
    const shiniesInWeek = datesWithShinies.filter(
      (entry) => entry.date >= weekStart && entry.date <= weekEnd
    )

    if (shiniesInWeek.length > maxInWeek) {
      maxInWeek = shiniesInWeek.length
      maxWeekPokemons = shiniesInWeek.map((entry) => entry.pokemon)
      const firstDate = shiniesInWeek[0].date
      const lastDate = shiniesInWeek[shiniesInWeek.length - 1].date
      const firstDay = Date.UTC(firstDate.getUTCFullYear(), firstDate.getUTCMonth(), firstDate.getUTCDate())
      const lastDay = Date.UTC(lastDate.getUTCFullYear(), lastDate.getUTCMonth(), lastDate.getUTCDate())
      maxWeekRange = {
        firstDate: firstDate.toISOString(),
        lastDate: lastDate.toISOString(),
        days: Math.round((lastDay - firstDay) / 86400000) + 1,
      }
    }
  }

  return { count: maxInWeek, pokemons: maxWeekPokemons, range: maxWeekRange }
}
