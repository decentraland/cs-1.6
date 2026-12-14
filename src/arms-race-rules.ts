import type { GunId } from './weapon-profiles'

export type MatchMode = 'classic' | 'armsrace'
export const MATCH_MODES: readonly MatchMode[] = ['classic', 'armsrace']
// Classic stays implemented but is not offered while Arms Race is the only playable mode.
export const PLAYABLE_MATCH_MODES: readonly MatchMode[] = ['armsrace']
export const DEFAULT_MATCH_MODE: MatchMode = 'armsrace'
export const MATCH_MODE_LABELS: Record<MatchMode, string> = { classic: 'CLASSIC', armsrace: 'ARMS RACE' }
export const ARMS_RACE_MINUTES: readonly number[] = [5, 10, 15]
export const DEFAULT_ARMS_RACE_MINUTES = 10
export const ARMS_RACE_RESPAWN_SECONDS = 2

// Pistols up to the AWP; a kill with the last gun wins.
export const ARMS_RACE_LADDER: readonly GunId[] = [
  'glock18',
  'usp',
  'p228',
  'fiveseven',
  'elite',
  'deagle',
  'tmp',
  'mac10',
  'mp5',
  'ump45',
  'p90',
  'm3',
  'xm1014',
  'galil',
  'famas',
  'sg552',
  'aug',
  'm4a1',
  'ak47',
  'awp'
]

export interface ArmsRaceEntry {
  address: string
  level: number
  kills: number
}

// Unsynced or unknown modes read as the default, so the classic team menu never flashes first.
export function parseMatchMode(value: string | undefined): MatchMode {
  return value === 'classic' || value === 'armsrace' ? value : DEFAULT_MATCH_MODE
}

export function parseArmsRaceMinutes(value: number | undefined): number {
  return ARMS_RACE_MINUTES.includes(value ?? 0) ? value! : DEFAULT_ARMS_RACE_MINUTES
}

export function armsRaceLevel(levels: readonly ArmsRaceEntry[], address: string): number {
  return levels.find((entry) => entry.address === address)?.level ?? 0
}

export function armsRaceGun(level: number): GunId {
  return ARMS_RACE_LADDER[Math.max(0, Math.min(ARMS_RACE_LADDER.length - 1, level))]
}

function entryFor(levels: ArmsRaceEntry[], address: string): ArmsRaceEntry {
  let entry = levels.find((candidate) => candidate.address === address)
  if (!entry) {
    entry = { address, level: 0, kills: 0 }
    levels.push(entry)
  }
  return entry
}

export interface ArmsRaceKill {
  killer: string
  victim: string
  // A knife kill also costs the victim one level.
  knife: boolean
}

export interface ArmsRaceResult {
  promoted: boolean
  demoted: boolean
  won: boolean
}

export function scoreArmsRaceKill(levels: ArmsRaceEntry[], kill: ArmsRaceKill): ArmsRaceResult {
  if (kill.killer === kill.victim) return { promoted: false, demoted: false, won: false }
  const killer = entryFor(levels, kill.killer)
  killer.kills++
  const won = killer.level >= ARMS_RACE_LADDER.length - 1
  if (!won) killer.level++
  let demoted = false
  if (kill.knife) {
    const victim = entryFor(levels, kill.victim)
    demoted = victim.level > 0
    if (demoted) victim.level--
  }
  return { promoted: !won, demoted, won }
}

// Time ran out: the highest level wins, then the most kills; an exact tie is a draw ('').
export function armsRaceLeader(levels: readonly ArmsRaceEntry[], players: readonly string[]): string {
  const ranked = players
    .map((address) => levels.find((entry) => entry.address === address) ?? { address, level: 0, kills: 0 })
    .sort((a, b) => b.level - a.level || b.kills - a.kills)
  const [first, second] = ranked
  if (!first || (second && second.level === first.level && second.kills === first.kills)) return ''
  return first.address
}

export interface Combatant {
  address: string
  team: number
}

// Arms Race is free-for-all: everyone but yourself is an enemy; classic keeps team immunity.
export function canDamage(freeForAll: boolean, attacker: Combatant, victim: Combatant): boolean {
  return freeForAll ? attacker.address !== victim.address : attacker.team !== victim.team
}

interface FlatPoint {
  x: number
  z: number
}

// With two-second respawns, return each life at the spawn whose nearest living player is farthest away.
export function farthestSpawn(spawns: readonly FlatPoint[], living: readonly FlatPoint[], tieBreak = 0): number {
  let best = -1,
    bestDistance = -1
  for (let offset = 0; offset < spawns.length; offset++) {
    const index = (offset + tieBreak) % spawns.length
    const nearest = Math.min(
      ...living.map((point) => Math.hypot(point.x - spawns[index].x, point.z - spawns[index].z)),
      Infinity
    )
    if (nearest > bestDistance) {
      best = index
      bestDistance = nearest
    }
  }
  return best
}
