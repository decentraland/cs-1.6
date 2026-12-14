import ReactEcs, { Label, UiEntity } from '@dcl/sdk/react-ecs'
import { Color4 } from '@dcl/sdk/math'
import { inputSystem, InputAction, PointerEventType } from '@dcl/sdk/ecs'
import { myProfile } from '@dcl/sdk/network'
import { BitmapText } from './bitmap-text'
import { capturePointer, isLocalPlayerReady } from './client'
import { room } from './index'
import { getMenuCursor, isTeamMenuOpen, spectatorMenu } from './menu-state'
import { amber, disabled, MenuButton, MenuFrame, MenuInfoPanel, menuLayout } from './menu-ui'
import { getPractice } from './practice'
import { isTouchPlatform } from './platform'
import { TouchMenu } from './touch-menu-ui'
import { isBotAddress } from './team-rules'
import { BOT_DIFFICULTIES, BOT_DIFFICULTY_PROFILES, BotDifficulty, parseBotDifficulty } from './bot-difficulty'
import {
  ARMS_RACE_LADDER,
  ARMS_RACE_MINUTES,
  DEFAULT_ARMS_RACE_MINUTES,
  MatchMode,
  parseArmsRaceMinutes,
  parseMatchMode,
  PLAYABLE_MATCH_MODES
} from './arms-race-rules'
import { armsRaceResultTitle } from './arms-race-ui'

const transparent = Color4.create(0, 0, 0, 0)
const briefing = [
  'Dust II - Bomb/Defuse',
  '*** GameHelper.com exclusive ***',
  'by DaveJ (http://www.johnsto.co.uk/)',
  'textures by MacMan (MacManInfi@aol.com)',
  '',
  'Counter-Terrorists: Prevent Terrorists',
  'from bombing chemical weapon crates.',
  'Team members must defuse any bombs',
  'that threaten targeted areas.',
  '',
  'Terrorists: The Terrorist carrying the',
  'C4 must destroy one of the chemical',
  'weapon stashes.',
  '',
  'Other Notes: There are 2 chemical',
  'weapon stashes in the mission.'
]
let joinKeyDown = false
let autoJoined = false

function teamCount(team: number) {
  return (
    getPractice()?.roster.filter((player) => player.connected && player.team === team && !isBotAddress(player.address))
      .length ?? 0
  )
}
export function joinTeam(team: 1 | 2) {
  if (spectatorMenu.open) capturePointer()
  spectatorMenu.close()
  room.send('teamJoin', { team })
}
export function autoAssignTeam() {
  joinTeam(teamCount(1) <= teamCount(2) ? 1 : 2)
}
export function spectateTeam() {
  if (spectatorMenu.open) capturePointer()
  spectatorMenu.close()
  room.send('teamSpectate', {})
}
export function leaveTeam() {
  spectatorMenu.close()
  room.send('teamLeave', {})
}
export function restartTeamMatch() {
  room.send('teamRestart', {})
}
// Shared by the whole match, like the bot_difficulty server cvar in CS 1.6.
export function setBotDifficulty(level: BotDifficulty) {
  room.send('botDifficulty', { level })
}

// Changing the mode or the Arms Race time limit restarts the match for everyone.
export function setMatchMode(mode: MatchMode, minutes = DEFAULT_ARMS_RACE_MINUTES) {
  room.send('matchMode', { mode, minutes })
}

const modeChoices: readonly { mode: MatchMode; minutes: number; label: string }[] = [
  { mode: 'classic' as const, minutes: DEFAULT_ARMS_RACE_MINUTES, label: 'CLASSIC' },
  ...ARMS_RACE_MINUTES.map((minutes) => ({ mode: 'armsrace' as const, minutes, label: `ARMS ${minutes}M` }))
].filter((choice) => PLAYABLE_MATCH_MODES.includes(choice.mode))

const armsRaceBriefing = [
  'Arms Race - Free For All',
  '',
  'Everyone is your enemy.',
  'You start with a pistol and respawn',
  'two seconds after dying.',
  'Each kill moves you up to the next',
  `gun, ${ARMS_RACE_LADDER.length} in all, ending with the AWP.`,
  'A kill with the AWP wins the match.',
  'A knife kill drops the victim a level.',
  '',
  'When time runs out the highest level',
  'wins. No buying, no bomb.'
]

// Keys 1/2 mirror Teammenu.res; the explorer has no 5/6 keys so auto assign and spectate stay click-only.
export function teamMenuInputSystem() {
  autoJoinArmsRace()
  if (isTouchPlatform()) return
  const one = inputSystem.isPressed(InputAction.IA_ACTION_3)
  const two = inputSystem.isPressed(InputAction.IA_ACTION_4)
  if (!one && !two) joinKeyDown = false
  if (joinKeyDown || !isTeamMenuOpen() || !isLocalPlayerReady() || inputSystem.isPressed(InputAction.IA_MODIFIER))
    return
  const armsRace = parseMatchMode(getPractice()?.mode) === 'armsrace'
  if (inputSystem.isTriggered(InputAction.IA_ACTION_3, PointerEventType.PET_DOWN)) {
    joinKeyDown = true
    if (armsRace) autoAssignTeam()
    else joinTeam(1)
  } else if (armsRace) return
  else if (inputSystem.isTriggered(InputAction.IA_ACTION_4, PointerEventType.PET_DOWN)) {
    joinKeyDown = true
    joinTeam(2)
  }
}

export function TeamMenu({ width, height, notice }: { width: number; height: number; notice?: string }) {
  const layout = menuLayout(width, height)
  const { x, y, size, font } = layout
  const match = getPractice()
  const ready = isLocalPlayerReady()
  const address = myProfile.userId?.toLowerCase()
  const seat = match?.roster.find((player) => player.address === address && player.connected)
  const playingSeat = seat?.team === 1 || seat?.team === 2
  const cursor = getMenuCursor()
  const difficulty = parseBotDifficulty(match?.botDifficulty)
  const mode = parseMatchMode(match?.mode)
  const modeSelected = (choice: { mode: MatchMode; minutes: number }) =>
    choice.mode === mode && (mode === 'classic' || choice.minutes === match?.armsRaceMinutes)
  const canChooseMode = ready && !!seat
  if (mode === 'armsrace')
    return (
      <ArmsRaceMenu
        width={width}
        height={height}
        notice={notice}
        seat={seat}
        difficulty={difficulty}
        canChooseMode={canChooseMode}
      />
    )
  if (isTouchPlatform()) {
    const row = (label: string, action: () => void, detail = '', enabled = ready) => ({
      label,
      action,
      detail: ready ? detail : 'CONNECTING...',
      enabled,
      info: []
    })
    const rows = [
      row('TERRORIST FORCES', () => joinTeam(1), `${teamCount(1)} players`),
      row('CT FORCES', () => joinTeam(2), `${teamCount(2)} players`),
      row('AUTO ASSIGN', autoAssignTeam),
      row('SPECTATE', spectateTeam),
      ...BOT_DIFFICULTIES.map((level) =>
        row(
          `BOTS: ${BOT_DIFFICULTY_PROFILES[level].label}`,
          () => setBotDifficulty(level),
          level === difficulty ? 'SELECTED' : '',
          ready && level !== difficulty
        )
      ),
      ...modeChoices.map((choice) =>
        row(
          `MODE: ${choice.label}`,
          () => setMatchMode(choice.mode, choice.minutes),
          modeSelected(choice) ? 'SELECTED' : seat ? 'RESTARTS MATCH' : 'JOIN FIRST',
          canChooseMode && !modeSelected(choice)
        )
      )
    ]
    if (seat) rows.push(row(seat.team === 0 ? 'LEAVE SPECTATOR' : 'LEAVE TEAM', leaveTeam))
    if (playingSeat && match?.matchOver) rows.push(row('PLAY AGAIN', restartTeamMatch))
    return (
      <TouchMenu
        width={width}
        height={height}
        title="SELECT TEAM"
        notice={notice}
        rows={rows}
        onClose={spectatorMenu.open ? () => spectatorMenu.close() : undefined}
      />
    )
  }
  const row = (label: string, top: number, action: () => void, enabled = ready) => (
    <MenuButton
      label={label}
      left={x(76)}
      top={y(top)}
      width={size(148)}
      height={size(20)}
      size={font}
      enabled={enabled}
      cursor={cursor}
      action={action}
    />
  )

  return (
    <MenuFrame width={width} height={height} title="SELECT TEAM" layout={layout} notice={notice}>
      {row('1 TERRORIST FORCES', 116, () => joinTeam(1))}
      {row('2 CT FORCES', 148, () => joinTeam(2))}
      {row('5 AUTO ASSIGN', 212, autoAssignTeam)}
      {row('6 SPECTATE', 244, spectateTeam)}
      {seat && row(seat.team === 0 ? 'LEAVE SPECTATOR' : 'LEAVE TEAM', 308, leaveTeam)}
      {!ready && (
        <BitmapText
          value="CONNECTING..."
          left={x(76)}
          top={y(340)}
          width={size(148)}
          height={size(20)}
          size={font}
          color={disabled}
        />
      )}
      {seat && (
        <BitmapText
          value={`JOINED ${seat.team === 0 ? 'SPECTATORS' : seat.team === 1 ? 'TERRORISTS' : 'CT FORCES'}`}
          left={x(76)}
          top={y(340)}
          width={size(148)}
          height={size(20)}
          size={font}
          color={amber}
        />
      )}
      {playingSeat && match?.matchOver && row('PLAY AGAIN', 372, restartTeamMatch)}
      {spectatorMenu.open &&
        row('RESUME SPECTATING', 372, () => {
          spectatorMenu.close()
          capturePointer()
        })}
      <BitmapText
        value="BOT SKILL"
        left={x(76)}
        top={y(412)}
        width={size(100)}
        height={size(20)}
        size={font}
        color={amber}
      />
      {BOT_DIFFICULTIES.map((level, index) => (
        <MenuButton
          key={level}
          label={
            level === difficulty ? `[${BOT_DIFFICULTY_PROFILES[level].label}]` : BOT_DIFFICULTY_PROFILES[level].label
          }
          left={x(180 + index * 84)}
          top={y(412)}
          width={size(76)}
          height={size(20)}
          size={font}
          enabled={ready && level !== difficulty}
          cursor={cursor}
          action={() => setBotDifficulty(level)}
        />
      ))}
      <BitmapText
        value="MODE"
        left={x(76)}
        top={y(436)}
        width={size(100)}
        height={size(20)}
        size={font}
        color={amber}
      />
      {modeChoices.map((choice, index) => (
        <MenuButton
          key={choice.label}
          label={modeSelected(choice) ? `[${choice.label}]` : choice.label}
          left={x(180 + index * 84)}
          top={y(436)}
          width={size(76)}
          height={size(20)}
          size={font}
          enabled={canChooseMode && !modeSelected(choice)}
          cursor={cursor}
          action={() => setMatchMode(choice.mode, choice.minutes)}
        />
      ))}
      <MenuInfoPanel
        layout={layout}
        lines={
          match?.matchOver
            ? [
                match.ctScore > match.tScore ? 'COUNTER-TERRORISTS WIN THE MATCH' : 'TERRORISTS WIN THE MATCH',
                '',
                `Counter-Terrorists: ${match.ctScore}`,
                `Terrorists: ${match.tScore}`,
                '',
                'PLAY AGAIN starts a fresh match.'
              ]
            : briefing
        }
      />
      <UiEntity
        uiTransform={{
          positionType: 'absolute',
          position: { left: 0, top: 0 },
          width: 1,
          height: 1,
          overflow: 'hidden',
          pointerFilter: 'none'
        }}
      >
        <Label
          value="Select a team"
          color={transparent}
          fontSize={1}
          uiTransform={{ width: 1, height: 1, pointerFilter: 'none' }}
        />
        {seat && (
          <Label
            value={`Joined ${seat.team === 0 ? 'Spectators' : seat.team === 1 ? 'Terrorists' : 'Counter-Terrorists'}`}
            color={transparent}
            fontSize={1}
            uiTransform={{ width: 1, height: 1, pointerFilter: 'none' }}
          />
        )}
      </UiEntity>
    </MenuFrame>
  )
}

function cycle<T>(values: readonly T[], current: T): T {
  return values[(values.indexOf(current) + 1) % values.length]
}

// Free-for-all keeps the CS 1.6 team menu frame: one numbered list on the left, the briefing on the right.
function ArmsRaceMenu(props: {
  width: number
  height: number
  notice?: string
  seat?: { team: number }
  difficulty: BotDifficulty
  canChooseMode: boolean
}) {
  const { width, height, notice, seat, difficulty, canChooseMode } = props
  const layout = menuLayout(width, height)
  const { x, y, size, font } = layout
  const match = getPractice()
  const ready = isLocalPlayerReady()
  const cursor = getMenuCursor()
  const playing = seat?.team === 1 || seat?.team === 2
  const minutes = parseArmsRaceMinutes(match?.armsRaceMinutes)
  const players = (match?.roster ?? []).filter(
    (candidate) => candidate.connected && (candidate.team === 1 || candidate.team === 2)
  ).length
  const skill = BOT_DIFFICULTY_PROFILES[difficulty].label
  const nextSkill = () => setBotDifficulty(cycle(BOT_DIFFICULTIES, difficulty))
  const nextMinutes = () => setMatchMode('armsrace', cycle(ARMS_RACE_MINUTES, minutes))
  const status = seat ? (seat.team === 0 ? 'SPECTATING' : 'IN THE GAME') : ready ? '' : 'CONNECTING...'
  if (isTouchPlatform()) {
    const row = (label: string, action: () => void, detail = '', enabled = ready) => ({
      label,
      action,
      detail: ready ? detail : 'CONNECTING...',
      enabled,
      info: []
    })
    const rows = [
      row('JOIN GAME', autoAssignTeam, playing ? 'JOINED' : `${players} playing`, ready && !playing),
      row('SPECTATE', spectateTeam),
      row(`BOT SKILL: ${skill}`, nextSkill),
      row(`TIME LIMIT: ${minutes} MIN`, nextMinutes, seat ? 'RESTARTS MATCH' : 'JOIN FIRST', canChooseMode)
    ]
    if (seat) rows.push(row(seat.team === 0 ? 'LEAVE SPECTATOR' : 'LEAVE GAME', leaveTeam))
    if (playing && match?.matchOver) rows.push(row('PLAY AGAIN', restartTeamMatch))
    return (
      <TouchMenu
        width={width}
        height={height}
        title="ARMS RACE"
        notice={notice}
        rows={rows}
        onClose={spectatorMenu.open ? () => spectatorMenu.close() : undefined}
      />
    )
  }
  const row = (label: string, top: number, action: () => void, enabled = ready) => (
    <MenuButton
      label={label}
      left={x(76)}
      top={y(top)}
      width={size(148)}
      height={size(20)}
      size={font}
      enabled={enabled}
      cursor={cursor}
      action={action}
    />
  )
  return (
    <MenuFrame width={width} height={height} title="ARMS RACE" layout={layout} notice={notice}>
      {row('1 JOIN GAME', 116, autoAssignTeam, ready && !playing)}
      {row(`2 BOT SKILL: ${skill}`, 148, nextSkill)}
      {row(`3 TIME: ${minutes} MIN`, 180, nextMinutes, canChooseMode)}
      {row('6 SPECTATE', 244, spectateTeam)}
      {seat && row(seat.team === 0 ? 'LEAVE SPECTATOR' : 'LEAVE GAME', 308, leaveTeam)}
      {status !== '' && (
        <BitmapText
          value={status}
          left={x(76)}
          top={y(340)}
          width={size(148)}
          height={size(20)}
          size={font}
          color={seat ? amber : disabled}
        />
      )}
      {playing && match?.matchOver && row('PLAY AGAIN', 372, restartTeamMatch)}
      {spectatorMenu.open &&
        row('RESUME SPECTATING', 372, () => {
          spectatorMenu.close()
          capturePointer()
        })}
      <MenuInfoPanel
        layout={layout}
        lines={
          match?.matchOver
            ? [armsRaceResultTitle(), '', 'PLAY AGAIN starts a fresh Arms Race.']
            : [...armsRaceBriefing, '', 'Changing the time limit restarts the match.']
        }
      />
    </MenuFrame>
  )
}

// Arms Race has no sides to pick: a fresh arrival joins once; SPECTATE or LEAVE GAME are still respected.
function autoJoinArmsRace() {
  const match = getPractice()
  if (autoJoined || !match || parseMatchMode(match.mode) !== 'armsrace' || !isLocalPlayerReady()) return
  autoJoined = true
  const address = myProfile.userId?.toLowerCase()
  if (!match.roster.some((seat) => seat.address === address && seat.connected)) autoAssignTeam()
}
