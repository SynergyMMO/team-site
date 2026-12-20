const TRAIT_POINTS = {
  Alpha: 100,
  Legendary: 250,
  'Secret Shiny': 10,
  Egg: 5,
  Safari: 5,
  Event: 5,
  'Honey Tree': 5,
  Fossil: 5,
  Swarm: 5,
  Fishing: 0,
  Headbutt: 10,
  Costumed: 50,
}

export { TRAIT_POINTS }

export function calculateShinyPointBreakdown(shiny, tierPoints, tierLookup) {
  if (shiny.Sold?.toLowerCase() === 'yes' || shiny.Flee?.toLowerCase() === 'yes') {
    return [{ source: shiny.Sold?.toLowerCase() === 'yes' ? 'Sold' : 'Flee', points: 0 }]
  }

  const tier = tierLookup[shiny.Pokemon.toLowerCase()] || null
  const tierPts = tierPoints[tier] || 0

  let basePts
  let baseSource = tier || 'Tier'
  let hasReplacementScore

  if (shiny.Legendary?.toLowerCase() === 'yes') {
    basePts = TRAIT_POINTS.Legendary
    baseSource = 'Legendary'
    hasReplacementScore = true
  } else if (shiny.Alpha?.toLowerCase() === 'yes') {
    basePts = TRAIT_POINTS.Alpha
    baseSource = 'Alpha'
    hasReplacementScore = true
  } else if (shiny.Costumed?.toLowerCase() === 'yes') {
    // If tier points exceed the costume baseline, use tier points.
    basePts = tierPts > TRAIT_POINTS.Costumed ? tierPts : TRAIT_POINTS.Costumed
    if (tierPts <= TRAIT_POINTS.Costumed) baseSource = 'Costumed'
    hasReplacementScore = true
  } else {
    basePts = tierPts
    hasReplacementScore = false
  }

  const breakdown = [{ source: baseSource, points: basePts }]

  for (const [trait, pts] of Object.entries(TRAIT_POINTS)) {
    if (hasReplacementScore || trait === 'Alpha' || trait === 'Legendary' || trait === 'Costumed') continue
    if (trait === 'Egg') {
      if (tier && tierPoints[tier] < tierPoints['Tier 1'] && shiny[trait]?.toLowerCase() === 'yes') {
        breakdown.push({ source: trait, points: pts })
      }
      continue
    }

    if (pts && shiny[trait]?.toLowerCase() === 'yes') breakdown.push({ source: trait, points: pts })
  }

  return breakdown
}

export function calculateShinyPoints(shiny, tierPoints, tierLookup) {
  return calculateShinyPointBreakdown(shiny, tierPoints, tierLookup)
    .reduce((total, entry) => total + entry.points, 0)
}
