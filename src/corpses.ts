import {
  AvatarBase,
  AvatarEquippedData,
  AvatarModifierArea,
  AvatarModifierType,
  AvatarShape,
  Entity,
  PlayerIdentityData,
  Transform,
  engine
} from '@dcl/sdk/ecs'
import { Quaternion } from '@dcl/sdk/math'
import { myProfile } from '@dcl/sdk/network'
import { Dead } from './components'
import { KillPrediction } from './kill-prediction-rules'

export const killPrediction = new KillPrediction()

// A scene cannot play an emote on another player's avatar, so each client drops a look-alike in
// place and hides the real one until the player is alive again.
const corpses = new Map<string, Entity>()
let hideArea: Entity | undefined
let excluded = ''

function bodyOf(address: string) {
  for (const [entity, identity] of engine.getEntitiesWith(PlayerIdentityData, Transform))
    if (identity.address.toLowerCase() === address) return entity
  return undefined
}

function dropCorpse(address: string, body: Entity) {
  const base = AvatarBase.getOrNull(body)
  const equipped = AvatarEquippedData.getOrNull(body)
  const transform = Transform.get(body)
  const forward = Quaternion.toEulerAngles(transform.rotation).y
  const corpse = engine.addEntity()
  Transform.create(corpse, { position: transform.position, rotation: Quaternion.fromEulerDegrees(0, forward, 0) })
  AvatarShape.create(corpse, {
    id: `corpse:${address}`,
    bodyShape: base?.bodyShapeUrn,
    skinColor: base?.skinColor,
    hairColor: base?.hairColor,
    eyeColor: base?.eyesColor,
    wearables: [...(equipped?.wearableUrns ?? [])],
    emotes: [],
    expressionTriggerId: 'knockOut',
    expressionTriggerTimestamp: Date.now()
  })
  corpses.set(address, corpse)
}

function hideRealAvatars() {
  const hidden = [...corpses.keys()]
  if (!hidden.length) {
    if (hideArea !== undefined) engine.removeEntity(hideArea)
    hideArea = undefined
    excluded = ''
    return
  }
  const visible: string[] = []
  for (const [, identity] of engine.getEntitiesWith(PlayerIdentityData))
    if (!corpses.has(identity.address.toLowerCase())) visible.push(identity.address)
  for (const [, avatar] of engine.getEntitiesWith(AvatarShape)) if (avatar.id) visible.push(avatar.id)
  const key = visible.join(',')
  if (hideArea !== undefined && key === excluded) return
  excluded = key
  if (hideArea === undefined) {
    hideArea = engine.addEntity()
    Transform.create(hideArea, { position: { x: 96, y: 64, z: 96 } })
  }
  AvatarModifierArea.createOrReplace(hideArea, {
    area: { x: 192, y: 128, z: 192 },
    modifiers: [AvatarModifierType.AMT_HIDE_AVATARS],
    excludeIds: visible
  })
}

export function corpseSystem(playerEntities: ReadonlyMap<string, Entity>) {
  const me = myProfile.userId?.toLowerCase()
  const now = Date.now() / 1000
  killPrediction.expire(now)
  const down = new Set<string>()
  for (const [address, player] of playerEntities) {
    if (address === me) continue
    const dead = Dead.has(player)
    if (dead) killPrediction.settle(address)
    if (dead || killPrediction.killed(address)) down.add(address)
  }
  for (const address of down) {
    if (corpses.has(address)) continue
    const body = bodyOf(address)
    if (body !== undefined) dropCorpse(address, body)
  }
  for (const [address, corpse] of corpses) {
    if (down.has(address)) continue
    engine.removeEntity(corpse)
    corpses.delete(address)
  }
  hideRealAvatars()
}

export function clearCorpses() {
  killPrediction.clear()
  for (const corpse of corpses.values()) engine.removeEntity(corpse)
  corpses.clear()
  hideRealAvatars()
}
