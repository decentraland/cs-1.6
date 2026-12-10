import { AvatarMask } from '@dcl/sdk/ecs'
import { stopEmote, triggerSceneEmote } from '~system/RestrictedActions'
import { Dead, PlayerEquipment, PlayerHealth, Weapon } from './components'
import { getLocalPlayerEntity } from './client'
import { getPractice } from './practice'
import { canHandleWeapons } from './round-rules'
import { profileByName } from './weapon-profiles'
import { HOLD_POSE_EMOTES, HoldPose, holdPose } from './hold-pose-rules'

let current: HoldPose | undefined

// Others see the local avatar carry its gun: an upper-body loop leaves the legs to running and jumping.
export function holdPoseSystem() {
  const player = getLocalPlayerEntity()
  const weapon = player === null ? undefined : Weapon.getOrNull(player)
  const next =
    player === null
      ? undefined
      : holdPose({
          alive: !Dead.has(player) && (PlayerHealth.getOrNull(player)?.current ?? 0) > 0,
          armed: canHandleWeapons(getPractice()),
          weapon: weapon ? profileByName(weapon.name) : undefined,
          bombSelected: !!PlayerEquipment.getOrNull(player)?.bombSelected
        })
  if (next === current) return
  current = next
  if (next) void triggerSceneEmote({ src: HOLD_POSE_EMOTES[next], loop: true, mask: AvatarMask.AM_UPPER_BODY })
  // Older mobile apps lack stopEmote; the pose then ends with the player's own movement.
  else if (typeof stopEmote === 'function') void stopEmote({})
}
