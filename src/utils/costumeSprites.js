const COSTUME_ROOT = 'images/Shiny Showcase/costumes'
const GENDERED_FOLLOWERS = new Set(['443', '444', '445'])

export function hasCostumeGenders(costume) {
  return /-[fm]$/.test(costume.files.front)
}

export function getBattleCostumePath(costume, { back = false, shiny = false, gender = 'f' } = {}) {
  let file = costume.files[back ? 'back' : 'front']
  if (shiny) file = file.replace('-n-', '-s-')
  if (hasCostumeGenders(costume)) file = file.replace(/-[fm]$/, `-${gender}`)
  return `${COSTUME_ROOT}/battle_sprites/${file}-1.webp`
}

export function getFollowerCostumePath(costume, { shiny = false, gender = 'f' } = {}) {
  const variant = GENDERED_FOLLOWERS.has(costume.id) ? gender : 'b'
  return `${COSTUME_ROOT}/follower_sprites/${costume.id}-${shiny ? 's' : 'n'}-${variant}-1.png`
}

export function getCostumeIconPath(costume, { shiny = false } = {}) {
  return `${COSTUME_ROOT}/monster_icons/${costume.id}-1-0${shiny ? '-s' : ''}.png`
}
