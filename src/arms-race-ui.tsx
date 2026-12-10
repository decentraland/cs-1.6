import ReactEcs, { UiEntity } from '@dcl/sdk/react-ecs'
import { engine } from '@dcl/sdk/ecs'
import { Color4 } from '@dcl/sdk/math'
import { myProfile } from '@dcl/sdk/network'
import { MatchLeaderboard } from './components'
import { getPractice } from './practice'
import { botIndex, BOT_NAMES, isBotAddress } from './team-rules'
import { ARMS_RACE_LADDER, armsRaceGun, armsRaceLeader, armsRaceLevel } from './arms-race-rules'
import { GUNS, GunId } from './weapon-profiles'
import { BitmapText } from './bitmap-text'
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

function GunSlot(props: { label: string; gun: GunId; top: number; color?: Color4 }) {
  const icon = DEATH_ICONS[deathIconKey(props.gun)]
  return (
    <UiEntity uiTransform={{ positionType: 'absolute', position: { left: 0, top: props.top }, width: 220, height: 24 }}>
      <BitmapText value={props.label} left={0} width={60} height={24} size={14} color={amber} />
      <Icon icon={icon} left={64} rowHeight={24} color={props.color} />
      <BitmapText
        value={GUNS[props.gun].name}
        left={64 + icon.rect[2] + 8}
        width={110}
        height={24}
        size={14}
        color={props.color ?? amber}
      />
    </UiEntity>
  )
}

// CS 1.6 HUD style under the radar: kill-feed weapon icons and HUD text, no panel.
export function ArmsRaceHud() {
  const match = getPractice()
  if (!match || match.mode !== 'armsrace' || match.matchOver || !['freeze', 'live'].includes(match.phase)) return null
  const local = myProfile.userId?.toLowerCase() ?? ''
  const playing = match.roster.filter((seat) => seat.connected && (seat.team === 1 || seat.team === 2))
  const seat = playing.find((candidate) => candidate.address === local)
  const leader = armsRaceLeader(
    match.armsRace,
    playing.map((candidate) => candidate.address)
  )
  const last = ARMS_RACE_LADDER.length - 1
  const level = armsRaceLevel(match.armsRace, local)
  const leaderText = leader
    ? `LEADER ${leader === local ? 'YOU' : matchPlayerName(leader)} - LEVEL ${armsRaceLevel(match.armsRace, leader) + 1}`
    : ''
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { left: 22, top: 142 },
        width: 240,
        height: 110,
        pointerFilter: 'none'
      }}
    >
      {seat && (
        <BitmapText
          value={`LEVEL ${level + 1}/${last + 1}`}
          left={0}
          top={0}
          width={200}
          height={22}
          size={14}
          color={amber}
        />
      )}
      {seat && <GunSlot label="NOW" gun={armsRaceGun(level)} top={24} />}
      {seat &&
        (level >= last ? (
          <BitmapText value="KILL TO WIN" left={0} top={52} width={200} height={24} size={14} color={amber} />
        ) : (
          <GunSlot label="NEXT" gun={armsRaceGun(level + 1)} top={52} color={dim} />
        ))}
      {leaderText !== '' && (
        <BitmapText value={leaderText} left={0} top={84} width={240} height={22} size={14} color={amber} />
      )}
    </UiEntity>
  )
}
