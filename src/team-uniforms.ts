import { AvatarBase, AvatarShape, engine, Entity, PlayerIdentityData } from '@dcl/sdk/ecs'
import { getPractice } from './practice'
import { teamUniform } from './team-uniform-rules'

const written = new Map<Entity, string>()

// Client-local: every client dresses every seated human from the synced roster; nothing is relayed.
export function teamUniformSystem() {
  const match = getPractice()
  const teams = new Map(
    (match?.roster ?? []).filter((seat) => seat.connected).map((seat) => [seat.address, seat.team] as const)
  )
  const present = new Set<Entity>()
  for (const [player, identity] of engine.getEntitiesWith(PlayerIdentityData)) {
    present.add(player)
    const uniform = teamUniform(
      teams.get(identity.address.toLowerCase()) ?? 0,
      AvatarBase.getOrNull(player) ?? undefined
    )
    const key = uniform?.key ?? ''
    if ((written.get(player) ?? '') === key) continue
    if (uniform) {
      written.set(player, key)
      AvatarShape.createOrReplace(player, {
        id: '',
        emotes: [],
        wearables: uniform.wearables,
        bodyShape: uniform.bodyShape,
        skinColor: uniform.skinColor,
        hairColor: uniform.hairColor,
        eyeColor: uniform.eyeColor
      })
    } else {
      written.delete(player)
      AvatarShape.deleteFrom(player)
    }
  }
  for (const player of written.keys()) if (!present.has(player)) written.delete(player)
}
