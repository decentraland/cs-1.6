import { HOLD_MOUNTS } from './hold-mounts'
import type { WeaponProfile } from './weapon-profiles'

export type HoldPose = 'pistol' | 'rifle' | 'dual'

export const HOLD_POSE_EMOTES: Record<HoldPose, string> = {
  pistol: 'assets/animations/hold_pistol_emote.glb',
  rifle: 'assets/animations/hold_rifle_emote.glb',
  dual: 'assets/animations/hold_dual_emote.glb'
}

export type HoldMount = { position: readonly number[]; rotation: readonly number[] }

function gunPose(weapon: WeaponProfile): HoldPose {
  if (weapon.id === 'elite') return 'dual'
  return weapon.slot === 'secondary' ? 'pistol' : 'rifle'
}

// Pistols are held out one-handed like CS 1.6, the Elites in both hands, every other gun shouldered;
// knife, grenades and C4 drop the pose.
export function holdPose(state: {
  alive: boolean
  armed: boolean
  weapon: WeaponProfile | undefined
  bombSelected: boolean
}): HoldPose | undefined {
  if (!state.alive || !state.armed || state.bombSelected || state.weapon?.kind !== 'gun') return undefined
  return gunPose(state.weapon)
}

// Where a world gun sits under the avatar's hand bone while its hold pose plays.
export function holdMount(weapon: WeaponProfile | undefined, hand: 'R' | 'L'): HoldMount | undefined {
  if (weapon?.kind !== 'gun') return undefined
  const mounts: Partial<Record<'R' | 'L', HoldMount>> = HOLD_MOUNTS[gunPose(weapon)]
  return mounts[hand]
}
