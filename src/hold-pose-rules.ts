import type { WeaponProfile } from './weapon-profiles'

export type HoldPose = 'pistol' | 'rifle'

export const HOLD_POSE_EMOTES: Record<HoldPose, string> = {
  pistol: 'assets/animations/hold_pistol_emote.glb',
  rifle: 'assets/animations/hold_rifle_emote.glb'
}

// Pistols are held out in the right hand, every other gun in both; knife, grenades and C4 drop the pose.
export function holdPose(state: {
  alive: boolean
  armed: boolean
  weapon: WeaponProfile | undefined
  bombSelected: boolean
}): HoldPose | undefined {
  if (!state.alive || !state.armed || state.bombSelected || state.weapon?.kind !== 'gun') return undefined
  return state.weapon.slot === 'secondary' ? 'pistol' : 'rifle'
}
