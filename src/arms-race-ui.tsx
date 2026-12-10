import ReactEcs, { Label, UiEntity } from '@dcl/sdk/react-ecs'
import { engine } from '@dcl/sdk/ecs'
import { Color4 } from '@dcl/sdk/math'
import { myProfile } from '@dcl/sdk/network'
import { MatchLeaderboard } from './components'
import { getPractice } from './practice'
import { botIndex, BOT_NAMES, isBotAddress } from './team-rules'
import { ARMS_RACE_LADDER, armsRaceGun, armsRaceLeader, armsRaceLevel } from './arms-race-rules'
import { GUNS } from './weapon-profiles'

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

// CS 1.6 HUD text: plain amber lines under the radar, like the round status messages, no panel.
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
  const lines: string[] = []
  if (seat) {
    const level = armsRaceLevel(match.armsRace, local)
    lines.push(`Level ${level + 1}/${last + 1}: ${GUNS[armsRaceGun(level)].name}`)
    lines.push(level >= last ? 'Next: kill to win' : `Next: ${GUNS[armsRaceGun(level + 1)].name}`)
  }
  if (leader)
    lines.push(
      `Leader: ${leader === local ? 'You' : matchPlayerName(leader)} (${armsRaceLevel(match.armsRace, leader) + 1})`
    )
  return (
    <UiEntity
      uiTransform={{
        positionType: 'absolute',
        position: { left: 22, top: 142 },
        width: 320,
        height: 22 * lines.length,
        flexDirection: 'column',
        pointerFilter: 'none'
      }}
    >
      {lines.map((line, index) => (
        <Label
          key={String(index)}
          value={line}
          color={amber}
          fontSize={15}
          textAlign="middle-left"
          uiTransform={{ width: 320, height: 22, pointerFilter: 'none' }}
        />
      ))}
    </UiEntity>
  )
}
