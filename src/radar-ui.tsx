import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { engine, PlayerIdentityData, Transform } from '@dcl/sdk/ecs'
import { Color4 } from '@dcl/sdk/math'
import { myProfile } from '@dcl/sdk/network'
import { Bot, Dead, PlayerAddress, PlayerHealth } from './components'
import { getLocalPlayerEntity } from './client'
import { getPractice } from './practice'
import { getBomb } from './bomb'
import { getFpsAimDirection } from './fps-camera'
import { radarMarkers, RadarMarker, RadarPlayer } from './radar-rules'
import { botAddress } from './team-rules'

let bombKey = '',
  flashStarted = 0
const shapes: Record<RadarMarker['shape'], readonly (readonly [number, number, number, number])[]> = {
  dot: [[-2, -2, 4, 4]],
  above: [
    [-2, -2, 6, 2],
    [0, 0, 2, 4]
  ],
  below: [
    [0, -2, 2, 4],
    [-2, 2, 6, 2]
  ],
  bomb: [
    [0, 0, 2, 2],
    [-2, -2, 2, 2],
    [-2, 2, 2, 2],
    [2, -2, 2, 2],
    [2, 2, 2, 2]
  ]
}

export function Radar({ width }: { width: number }) {
  const match = getPractice(),
    player = getLocalPlayerEntity(),
    local = myProfile.userId?.toLowerCase() ?? ''
  const seat = match?.roster.find((seat) => seat.address === local && seat.connected)
  if (
    !match ||
    player === null ||
    Dead.has(player) ||
    (PlayerHealth.getOrNull(player)?.current ?? 0) <= 0 ||
    ['ready', 'waiting'].includes(match.phase) ||
    match.matchOver
  )
    return null
  const origin = Transform.getOrNull(engine.PlayerEntity)?.position
  if (!origin || !seat || seat.eligibleRound > match.round) return null
  const positions = new Map(
    Array.from(engine.getEntitiesWith(PlayerIdentityData, Transform)).map(([, identity, transform]) => [
      identity.address.toLowerCase(),
      transform.position
    ])
  )
  const alive = new Map(
    Array.from(engine.getEntitiesWith(PlayerAddress, PlayerHealth)).map(([entity, identity, health]) => [
      identity.address,
      !Dead.has(entity) && health.current > 0
    ])
  )
  const players: RadarPlayer[] = match.roster
    .filter((seat) => positions.has(seat.address))
    .map((seat) => ({ ...seat, alive: alive.get(seat.address) === true, position: positions.get(seat.address)! }))
  for (const [, bot, transform] of engine.getEntitiesWith(Bot, Transform))
    players.push({
      address: botAddress(bot.index),
      team: bot.team,
      connected: true,
      eligibleRound: match.round,
      alive: bot.alive,
      position: transform.position
    })
  const bomb = getBomb()
  const key = `${match.round}:${bomb?.phase}:${bomb?.position.x}:${bomb?.position.z}`
  const now = Date.now() / 1000
  if (key !== bombKey) {
    bombKey = key
    flashStarted = now
  }
  // Free-for-all Arms Race has no teammates to show.
  const markers = radarMarkers(
    match.mode === 'armsrace' ? [] : players,
    local,
    seat?.team ?? 2,
    match.round,
    origin,
    getFpsAimDirection(),
    bomb,
    Math.floor((now - flashStarted) / 0.5) % 2 === 0
  )
  const scale = Math.min(1, width / 640)
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { left: 0, top: 0 },
        width: 128 * scale,
        height: 128 * scale,
        pointerFilter: 'none'
      }}
      uiBackground={{
        texture: { src: 'assets/ui/radar.png', filterMode: 'point' },
        textureMode: 'stretch',
        color: Color4.create(25 / 255, 75 / 255, 25 / 255, 1)
      }}
    >
      {markers.map((marker) => (
        <UiEntity
          key={marker.id}
          uiTransform={{
            positionType: 'absolute',
            position: { left: (64 + Math.trunc(marker.x)) * scale, top: (64 + Math.trunc(marker.y)) * scale },
            width: 0,
            height: 0,
            pointerFilter: 'none'
          }}
        >
          {shapes[marker.shape].map(([left, top, width, height], index) => (
            <UiEntity
              key={String(index)}
              uiTransform={{
                positionType: 'absolute',
                position: { left: left * scale, top: top * scale },
                width: width * scale,
                height: height * scale,
                pointerFilter: 'none'
              }}
              uiBackground={{ color: marker.red ? Color4.Red() : Color4.White() }}
            />
          ))}
        </UiEntity>
      ))}
    </UiEntity>
  )
}
