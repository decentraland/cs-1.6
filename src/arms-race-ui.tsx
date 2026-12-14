import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { engine } from '@dcl/sdk/ecs'
import { Color4 } from '@dcl/sdk/math'
import { myProfile } from '@dcl/sdk/network'
import { MatchLeaderboard } from './components'
import { getPractice } from './practice'
import { botIndex, BOT_NAMES, isBotAddress } from './team-rules'
import { ARMS_RACE_LADDER, armsRaceGun, armsRaceLeader, armsRaceLevel } from './arms-race-rules'
import { GUNS, GunId } from './weapon-profiles'
import { BitmapText, bitmapTextWidth } from './bitmap-text'
import { DEATH_ICONS } from './death-icons'
import { deathIconKey } from './kill-feed'
import { Icon } from './kill-feed-ui'

const amber = Color4.create(1, 176 / 255, 0, 1)

export function isArmsRaceMatch() {
  return getPractice()?.mode === 'armsrace'
}

export function matchPlayerName(address: string): string {
  if (isBotAddress(address)) return `BOT ${BOT_NAMES[botIndex(address)] ?? address}`
  for (const [, board] of engine.getEntitiesWith(MatchLeaderboard)) {
    const player = board.players.find((candidate) => candidate.address === address)
    if (player) return player.name
  }
  return address.slice(0, 10) + '...'
}

export function armsRaceResultTitle(): string {
  const winner = getPractice()?.winner ?? ''
  return winner ? `${matchPlayerName(winner)} wins the Arms Race!` : 'Arms Race Draw!'
}

const dim = Color4.create(1, 80 / 255, 0, 0.45)
const empty = Color4.create(1, 176 / 255, 0, 0.18)
const PIP = 7
const PIP_GAP = 2

const ICON_SCALE = 1.5

function iconWidth(gun: GunId, scale: number) {
  return DEATH_ICONS[deathIconKey(gun)].rect[2] * scale
}

function GunIcon(props: { gun: GunId; left: number; scale?: number; color?: Color4 }) {
  return (
    <Icon
      icon={DEATH_ICONS[deathIconKey(props.gun)]}
      left={props.left}
      rowHeight={32}
      scale={props.scale}
      color={props.color}
    />
  )
}

function Progress(props: { level: number; levels: number; top: number }) {
  return (
    <UiEntity uiTransform={{ positionType: 'absolute', position: { left: 0, top: props.top }, width: 240, height: 14 }}>
      {Array.from({ length: props.levels }, (_, index) => (
        <UiEntity
          key={`pip${index}`}
          uiTransform={{
            positionType: 'absolute',
            position: { left: index * (PIP + PIP_GAP), top: 3 },
            width: PIP,
            height: 8
          }}
          uiBackground={{ color: index <= props.level ? amber : empty }}
        />
      ))}
      <BitmapText
        value={`${props.level + 1}/${props.levels}`}
        left={props.levels * (PIP + PIP_GAP) + 6}
        top={-5}
        width={60}
        height={22}
        size={14}
        color={amber}
      />
    </UiEntity>
  )
}

// CS 1.6 HUD style under the radar: the gun in hand, the next one dimmed, and the ladder as pips.
export function ArmsRaceHud() {
  const match = getPractice()
  if (!match || match.mode !== 'armsrace' || match.matchOver || !['freeze', 'live'].includes(match.phase)) return null
  const local = myProfile.userId?.toLowerCase() ?? ''
  const playing = match.roster.filter((seat) => seat.connected && (seat.team === 1 || seat.team === 2))
  const seat = playing.find((candidate) => candidate.address === local)
  if (!seat) return null
  const leader = armsRaceLeader(
    match.armsRace,
    playing.map((candidate) => candidate.address)
  )
  const last = ARMS_RACE_LADDER.length - 1
  const level = armsRaceLevel(match.armsRace, local)
  const current = armsRaceGun(level)
  const nameLeft = iconWidth(current, ICON_SCALE) + 8
  const nextLeft = nameLeft + bitmapTextWidth(GUNS[current].name, 14) + 12
  const leaderText =
    leader && leader !== local ? `LEADER ${matchPlayerName(leader)} ${armsRaceLevel(match.armsRace, leader) + 1}` : ''
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { left: 60, top: 142 },
        width: 300,
        height: 84,
        pointerFilter: 'none'
      }}
    >
      <GunIcon gun={current} left={0} scale={ICON_SCALE} color={amber} />
      <BitmapText value={GUNS[current].name} left={nameLeft} top={4} width={110} height={24} size={14} color={amber} />
      {level >= last ? (
        <BitmapText value="KILL TO WIN" left={nextLeft} top={4} width={120} height={24} size={14} color={amber} />
      ) : (
        <GunIcon gun={armsRaceGun(level + 1)} left={nextLeft} color={dim} />
      )}
      <Progress level={level} levels={last + 1} top={38} />
      {leaderText !== '' && (
        <BitmapText value={leaderText} left={0} top={58} width={240} height={22} size={14} color={amber} />
      )}
    </UiEntity>
  )
}
