import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildMvpRanking, buildTeamRoster, buildWarResults } from './warResults.js'
import { calculateShinyPoints } from '../../utils/points.js'

const teams = [
  { id: 'cobalion', captain: 'CAPTAIN', players: ['captain', 'Hunter', 'No Hits'] },
  { id: 'virizion', captain: 'Other', players: [] },
]
const tierPoints = { 'Tier 1': 45, 'Tier 5': 10 }
const tierLookup = { pikachu: 'Tier 5', eevee: 'Tier 1' }

test('ranks members by their combined hit points, including zero-point and example hits', () => {
  const hits = [
    { id: '1', team: 'cobalion', player: ' Captain ', pokemon: 'Pikachu', points: 10 },
    { id: '2', team: 'virizion', player: 'Other', pokemon: 'Eevee', points: 45 },
    { id: '3', team: 'cobalion', player: 'CAPTAIN', pokemon: 'Eevee', points: 50, example: true },
    { id: '4', team: 'cobalion', player: 'Hunter', pokemon: 'Pikachu', points: 0 },
    { id: '5', team: 'virizion', player: 'Other', pokemon: 'Pikachu', points: 0 },
  ]
  const ranking = buildMvpRanking(hits)
  assert.deepEqual(ranking.map(member => [member.name, member.points, member.hits.map(hit => hit.id)]), [
    ['Captain', 60, ['1', '3']],
    ['Other', 45, ['2', '5']],
    ['Hunter', 0, ['4']],
  ])
  assert.deepEqual(buildMvpRanking([]), [])
})

test('scores captain and roster catches once, filters UTC boundaries, and sorts by points', () => {
  const database = {
    Captain: { shinies: {
      before: { Pokemon: 'Pikachu', date_caught: '2026-12-24T15:59:59Z' },
      first: { Pokemon: 'Pikachu', date_caught: '2026-12-24T16:00:00Z' },
      last: { Pokemon: 'Eevee', date_caught: '2027-01-08T15:59:59.999Z' },
      after: { Pokemon: 'Eevee', date_caught: '2027-01-08T16:00:00Z' },
      unknown: { Pokemon: 'Eevee', Month: 'December', Year: '2026' },
    } },
    HUNTER: { shinies: {
      alpha: { Pokemon: 'Pikachu', date_caught: '2027-01-01T00:00:00Z', Alpha: 'Yes' },
    } },
    Other: { shinies: {
      hit: { Pokemon: 'Pikachu', date_caught: '2027-01-01T00:00:00Z' },
    } },
    Outsider: { shinies: {
      hit: { Pokemon: 'Eevee', date_caught: '2027-01-01T00:00:00Z' },
    } },
  }

  const result = buildWarResults(database, teams, tierPoints, tierLookup)
  assert.deepEqual(result.hits.map(hit => [hit.player, hit.pokemon, hit.points]), [
    ['HUNTER', 'Pikachu', 100],
    ['Captain', 'Eevee', 45],
    ['Captain', 'Pikachu', 10],
    ['Other', 'Pikachu', 10],
  ])
  assert.deepEqual(result.teams.map(team => team.points), [155, 10])
  assert.deepEqual(result.teams[0].roster, [
    { name: 'Hunter', captain: false, points: 100 },
    { name: 'CAPTAIN', captain: true, points: 55 },
    { name: 'No Hits', captain: false, points: 0 },
  ])
  assert.deepEqual(result.teams[1].roster, [
    { name: 'Other', captain: true, points: 10 },
  ])
})

test('keeps captains and players visible without inventing scores while results are unavailable', () => {
  assert.deepEqual(buildTeamRoster(teams[0]), [
    { name: 'CAPTAIN', captain: true, points: null },
    { name: 'Hunter', captain: false, points: null },
    { name: 'No Hits', captain: false, points: null },
  ])
})

test('returns zero scores for empty rosters and invalid or missing dates', () => {
  const result = buildWarResults({
    Captain: { shinies: {
      invalid: { Pokemon: 'Pikachu', date_caught: 'not a date' },
      missing: { Pokemon: 'Pikachu' },
    } },
  }, teams, tierPoints, tierLookup)
  assert.deepEqual(result.hits, [])
  assert.deepEqual(result.teams.map(team => team.points), [0, 0])
})

test('scores explicitly marked roster catches regardless of date, but not unmarked catches', () => {
  const database = {
    ' Captain ': { shinies: {
      marked: { Pokemon: 'Eevee', '2026 Team War': 'Yes' },
      markedInRange: { Pokemon: 'Pikachu', date_caught: '2027-01-01T00:00:00Z', '2026 Team War': 'Yes' },
      excluded: { Pokemon: 'Eevee', date_caught: '2027-01-01T00:00:00Z', '2026 Team War': 'No' },
    } },
    hunter: { shinies: {
      marked: { Pokemon: 'Pikachu', date_caught: 'invalid', '2026 Team War': 'Yes' },
    } },
    Outsider: { shinies: {
      marked: { Pokemon: 'Eevee', '2026 Team War': 'Yes' },
    } },
  }
  const result = buildWarResults(database, teams, tierPoints, tierLookup)
  assert.deepEqual(result.hits.map(hit => [hit.player, hit.pokemon, hit.points]), [
    [' Captain ', 'Eevee', 45],
    [' Captain ', 'Pikachu', 10],
    ['hunter', 'Pikachu', 10],
  ])
  assert.equal(result.teams[0].points, 65)
  assert.equal(result.teams[0].roster[0].points, 55)
})

test('includes removable example hits in sorted hits, captain totals, and team scores', () => {
  const examples = [
    { team: 'cobalion', player: 'CAPTAIN', pokemon: 'Cobalion', points: 50 },
    { team: 'virizion', player: 'Other', pokemon: 'Virizion', points: 10 },
  ]
  const database = {
    Captain: { shinies: {
      hit: { Pokemon: 'Eevee', date_caught: '2027-01-01T00:00:00Z' },
    } },
  }
  const result = buildWarResults(database, teams, tierPoints, tierLookup, examples)
  assert.deepEqual(result.hits.map(hit => [hit.pokemon, hit.points, Boolean(hit.example)]), [
    ['Cobalion', 50, true],
    ['Eevee', 45, false],
    ['Virizion', 10, true],
  ])
  assert.deepEqual(result.teams.map(team => team.points), [95, 10])
  assert.equal(result.teams[0].roster[0].points, 95)

  const withoutExamples = buildWarResults(database, teams, tierPoints, tierLookup, [])
  assert.deepEqual(withoutExamples.hits.map(hit => hit.pokemon), ['Eevee'])
  assert.deepEqual(withoutExamples.teams.map(team => team.points), [45, 0])
})

test('awards 250 points for Legendary Pokemon', () => {
  const database = {
    Captain: { shinies: {
      legendary: { Pokemon: 'Zapdos', date_caught: '2027-01-01T00:00:00Z', Legendary: 'Yes' },
      normal: { Pokemon: 'Pikachu', date_caught: '2027-01-01T00:00:00Z' },
    } },
  }
  const result = buildWarResults(database, teams, tierPoints, tierLookup)
  assert.deepEqual(result.hits.map(hit => [hit.pokemon, hit.points]), [
    ['Zapdos', 250],
    ['Pikachu', 10],
  ])
  assert.deepEqual(result.teams[0].points, 260)
})

test('Legendary takes precedence over other replacement scores like Alpha', () => {
  const database = {
    Captain: { shinies: {
      legendary: { Pokemon: 'Zapdos', date_caught: '2027-01-01T00:00:00Z', Legendary: 'Yes', Alpha: 'Yes' },
      alpha: { Pokemon: 'Pikachu', date_caught: '2027-01-01T00:00:00Z', Alpha: 'Yes' },
    } },
  }
  const result = buildWarResults(database, teams, tierPoints, tierLookup)
  assert.deepEqual(result.hits.map(hit => [hit.pokemon, hit.points]), [
    ['Zapdos', 250],
    ['Pikachu', 100],
  ])
})

test('uses event-specific Tier 3 points and awards configured PokeDex entries', () => {
  const database = {
    Captain: { shinies: {
      tier3: { Pokemon: 'Pikachu', date_caught: '2027-01-01T00:00:00Z' },
      dexEntry: { Pokemon: 'Eevee', date_caught: '2027-01-01T00:00:00Z' },
      unlisted: { Pokemon: 'Pikachu', date_caught: '2027-01-01T00:00:00Z' },
    } },
  }
  const result = buildWarResults(database, teams, { ...tierPoints, 'Tier 3': 30 }, {
    pikachu: 'Tier 3',
    eevee: 'Tier 1',
  }, [], ['EEVEE'])

  assert.deepEqual(result.hits.map(hit => [hit.pokemon, hit.points]), [
    ['Eevee', 55],
    ['Pikachu', 25],
    ['Pikachu', 25],
  ])
})

test('Mystery Ball shinies are worth exactly 3 points regardless of other bonuses', () => {
  const result = buildWarResults({
    Captain: { shinies: {
      mysteryBall: {
        Pokemon: 'Eevee',
        date_caught: '2027-01-01T00:00:00Z',
        MysteriousBall: 'Yes',
        Legendary: 'Yes',
        Alpha: 'Yes',
      },
      soldMysteryBall: {
        Pokemon: 'Eevee',
        date_caught: '2027-01-01T00:00:00Z',
        MysteriousBall: 'Yes',
        Sold: 'Yes',
      },
    } },
  }, teams, tierPoints, tierLookup, [], ['Eevee'])

  assert.deepEqual(result.hits.map(hit => [hit.pokemon, hit.points]), [
    ['Eevee', 3],
    ['Eevee', 0],
  ])
})

test('Egg shinies use a 30-point base or higher tier points like Costumed shinies', () => {
  const result = buildWarResults({
    Captain: { shinies: {
      belowBase: {
        Pokemon: 'Pikachu',
        date_caught: '2027-01-01T00:00:00Z',
        Egg: 'Yes',
        Safari: 'Yes',
      },
      aboveBase: {
        Pokemon: 'Eevee',
        date_caught: '2027-01-01T00:00:00Z',
        Egg: 'Yes',
      },
    } },
  }, teams, { ...tierPoints, 'Tier 3': 30 }, {
    pikachu: 'Tier 3',
    eevee: 'Tier 1',
  })

  assert.deepEqual(result.hits.map(hit => [hit.pokemon, hit.points]), [
    ['Eevee', 45],
    ['Pikachu', 30],
  ])
})

test('Costumed shinies use a 50-point base or higher tier points', () => {
  const result = buildWarResults({
    Captain: { shinies: {
      belowBase: {
        Pokemon: 'Pikachu',
        date_caught: '2027-01-01T00:00:00Z',
        Costumed: 'Yes',
      },
      aboveBase: {
        Pokemon: 'Eevee',
        date_caught: '2027-01-01T00:00:00Z',
        Costumed: 'Yes',
      },
    } },
  }, teams, { ...tierPoints, 'Tier 0': 60 }, {
    pikachu: 'Tier 5',
    eevee: 'Tier 0',
  })

  assert.deepEqual(result.hits.map(hit => [hit.pokemon, hit.points]), [
    ['Eevee', 60],
    ['Pikachu', 50],
  ])
})

test('adds only selected bonus days and shows all sources in team and roster totals', () => {
  const result = buildWarResults({
    Captain: { shinies: {
      hit: {
        Pokemon: 'Pikachu', '2026 Team War': 'Yes', Fishing: 'Yes', Safari: 'Yes',
        '2026 War Fishing Friday': 'Yes', '2026 War Single Saturday': 'Yes',
        '2026 War Type Match Tuesday': 'Yes', '2026 War Safari Sunday': 'Yes',
      },
      unselected: {
        Pokemon: 'Pikachu', '2026 Team War': 'Yes', Fishing: 'Yes',
        '2026 War Fishing Friday': 'No',
      },
    } },
  }, teams, tierPoints, tierLookup, [], ['Pikachu'])

  assert.deepEqual(result.hits[0].breakdown, [
    { source: 'Tier 5', points: 10 },
    { source: 'Safari', points: 5 },
    { source: 'PokedexEntry', points: 10 },
    { source: 'typeMatchTuesdays', points: 2 },
    { source: 'fishingFriday', points: 3 },
    { source: 'singleSaturdays', points: 6 },
    { source: 'safariSunday', points: 10 },
  ])
  assert.equal(result.hits[0].points, 46)
  assert.equal(result.hits[1].points, 20)
  assert.equal(result.teams[0].points, 66)
  assert.equal(result.teams[0].roster[0].points, 66)
})

test('scores each matching Type Match Tuesday type using the hit week', () => {
  const result = buildWarResults({
    Captain: { shinies: {
      weekOne: {
        Pokemon: 'Sneasel',
        date_caught: '2026-12-28',
        '2026 War Type Match Tuesday': 'Yes',
      },
      weekTwo: {
        Pokemon: 'Sneasel',
        date_caught: '2027-01-05T12:00:00Z',
        '2026 War Type Match Tuesday': 'Yes',
      },
      lateWeekOne: {
        Pokemon: 'Sneasel',
        date_caught: '2026-12-30',
        '2026 War Type Match Tuesday': 'Yes',
      },
      unselected: {
        Pokemon: 'Sneasel',
        date_caught: '2026-12-28',
        '2026 War Type Match Tuesday': 'No',
      },
    } },
  }, teams, { ...tierPoints, 'Tier 4': 15 }, { ...tierLookup, sneasel: 'Tier 4' }, [], [], [
    { date: '2026-12-29', types: ['Dark', 'Ice'] },
    { date: '2027-01-05', types: ['Dark', 'Water'] },
  ])

  assert.deepEqual(result.hits.map(hit => hit.points), [19, 19, 17, 15])
  assert.deepEqual(
    result.hits.map(hit => hit.breakdown.filter(({ source }) => source === 'typeMatchTuesdays')),
    [
      [{ source: 'typeMatchTuesdays', points: 4 }],
      [{ source: 'typeMatchTuesdays', points: 4 }],
      [{ source: 'typeMatchTuesdays', points: 2 }],
      [],
    ]
  )
  assert.equal(result.teams[0].points, 70)
})

test('sold and mystery ball catches ignore selected bonus days', () => {
  const result = buildWarResults({
    Captain: { shinies: {
      sold: { Pokemon: 'Pikachu', '2026 Team War': 'Yes', Sold: 'Yes', '2026 War Fishing Friday': 'Yes' },
      safariFlee: { Pokemon: 'Sunkern', '2026 Team War': 'Yes', Safari: 'Yes', Sold: 'Yes', '2026 War Safari Sunday': 'Yes' },
      mystery: { Pokemon: 'Pikachu', '2026 Team War': 'Yes', MysteriousBall: 'Yes', '2026 War Safari Sunday': 'Yes' },
    } },
  }, teams, tierPoints, tierLookup)

  assert.deepEqual(result.hits.map(hit => hit.breakdown), [
    [{ source: 'MysteriousBall', points: 3 }],
    [{ source: 'Flee', points: 1 }],
    [{ source: 'Sold', points: 0 }],
  ])
})

test('shared SHOTM scoring still applies traits and replacement scores', () => {
  assert.equal(calculateShinyPoints({
    Pokemon: 'Pikachu', Egg: 'Yes', Safari: 'Yes', Event: 'Yes',
  }, tierPoints, tierLookup), 25)
  assert.equal(calculateShinyPoints({
    Pokemon: 'Pikachu', Alpha: 'Yes', Safari: 'Yes',
  }, tierPoints, tierLookup), 100)
  assert.equal(calculateShinyPoints({
    Pokemon: 'Eevee', Egg: 'Yes',
  }, tierPoints, tierLookup), 45)
})
