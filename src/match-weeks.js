import { parseRoster, parseWeek } from './workbooks.js'

const assetUrl = (path) => import.meta.env.BASE_URL + path.split('/').map(encodeURIComponent).join('/')
const normalizePlayer = (name) => String(name || '').normalize('NFC').trim().replace(/\s+/gu, ' ').toLowerCase()

async function readAsset(path, signal, format) {
  const response = await fetch(assetUrl(path), { signal, cache: 'no-cache' })
  if (!response.ok) throw new Error(`Réponse HTTP ${response.status}.`)
  return format === 'json' ? response.json() : response.arrayBuffer()
}

export function validateManifest(manifest) {
  if (!manifest || typeof manifest.demoData !== 'boolean' || typeof manifest.seasonComplete !== 'boolean' ||
      !Array.isArray(manifest.weeks)) {
    throw new Error('Le fichier match-weeks.json doit définir demoData, seasonComplete et la liste weeks.')
  }
  const ids = new Set()
  const files = new Set()
  for (const [index, week] of manifest.weeks.entries()) {
    const virtualPending = week?.pendingOnly === true && week.file === undefined
    if (!week || typeof week.id !== 'string' || !/^GW[1-9][0-9]*$/.test(week.id) ||
        typeof week.label !== 'string' || !week.label.trim() ||
        (!virtualPending && (typeof week.file !== 'string' || !/^[A-Za-z0-9 _-]+\.xlsx$/i.test(week.file))) ||
        typeof week.complete !== 'boolean' || ids.has(week.id) ||
        (!virtualPending && files.has(week.file.toLowerCase()))) {
      throw new Error(`Entrée ${index + 1} invalide ou en double dans match-weeks.json.`)
    }
    ids.add(week.id)
    if (!virtualPending) files.add(week.file.toLowerCase())
  }
  if (manifest.seasonComplete && (!manifest.weeks.length || manifest.weeks.some((week) => !week.complete))) {
    throw new Error('Toutes les journées doivent être terminées pour clôturer la saison.')
  }
  return manifest
}

async function loadEdition(edition, signal) {
  const root = edition.path.replace(/\/$/, '')
  const manifestPath = `${root}/${edition.manifest}`
  let manifest
  try {
    manifest = validateManifest(await readAsset(manifestPath, signal, 'json'))
  } catch (error) {
    throw new Error(`${edition.label} — impossible de charger ${edition.manifest}. ${error.message}`)
  }

  let roster
  try {
    const sourceRoster = parseRoster(await readAsset(`${root}/${edition.template}`, signal))
    const excludedPlayers = new Set((edition.excludePlayers || []).map(normalizePlayer))
    roster = new Map([...sourceRoster].filter(([, team]) => !excludedPlayers.has(normalizePlayer(team.player))))
  } catch (error) {
    throw new Error(`${edition.label} — impossible de charger les équipes depuis ${edition.template}. ${error.message}`)
  }

  const cancelledPlayers = new Set((edition.cancelPlayers || []).map(normalizePlayer))
  const cancelledTeams = new Set([...roster.values()]
    .filter((team) => cancelledPlayers.has(normalizePlayer(team.player)))
    .map((team) => team.team))

  const weeks = await Promise.all(manifest.weeks.map(async (week) => {
    if (week.pendingOnly) return { ...week, matches: [], issues: [] }
    try {
      return parseWeek(await readAsset(`${root}/${week.file}`, signal), week, roster, cancelledTeams)
    } catch (error) {
      return { ...week, matches: [], issues: [`${week.id} · ${week.file} — ${error.message}`] }
    }
  }))
  return { ...edition, data: { demoData: manifest.demoData, seasonComplete: manifest.seasonComplete, roster, weeks } }
}

export async function loadEditions(signal) {
  let index
  try {
    index = await readAsset('Edition/editions.json', signal, 'json')
  } catch (error) {
    throw new Error(`Impossible de charger la liste des éditions. ${error.message}`)
  }
  if (!Array.isArray(index?.editions) || !index.editions.length) {
    throw new Error('Edition/editions.json doit définir au moins une édition.')
  }
  const ids = new Set()
  for (const edition of index.editions) {
    if (!edition || typeof edition.id !== 'string' || !/^edition-[a-z0-9-]+$/i.test(edition.id) ||
        typeof edition.label !== 'string' || typeof edition.path !== 'string' ||
        typeof edition.template !== 'string' || typeof edition.manifest !== 'string' ||
        (edition.excludePlayers !== undefined && (!Array.isArray(edition.excludePlayers) ||
          edition.excludePlayers.some((player) => typeof player !== 'string'))) ||
        (edition.cancelPlayers !== undefined && (!Array.isArray(edition.cancelPlayers) ||
          edition.cancelPlayers.some((player) => typeof player !== 'string'))) || ids.has(edition.id)) {
      throw new Error('Une édition est mal configurée ou possède un identifiant en double.')
    }
    ids.add(edition.id)
  }
  return Promise.all(index.editions.map((edition) => loadEdition(edition, signal)))
}
