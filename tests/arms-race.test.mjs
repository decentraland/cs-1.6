import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  ARMS_RACE_LADDER,
  armsRaceGun,
  armsRaceLeader,
  armsRaceLevel,
  canDamage,
  farthestSpawn,
  parseArmsRaceMinutes,
  parseMatchMode,
  scoreArmsRaceKill
} from '../src/arms-race-rules.ts'

test('every kill moves the killer one gun up the ladder', () => {
  const levels = []
  assert.equal(armsRaceGun(armsRaceLevel(levels, 'a')), 'glock18')
  assert.deepEqual(scoreArmsRaceKill(levels, { killer: 'a', victim: 'b', knife: false }), {
    promoted: true,
    demoted: false,
    won: false
  })
  assert.equal(armsRaceGun(armsRaceLevel(levels, 'a')), 'usp')
  assert.equal(armsRaceLevel(levels, 'b'), 0)
})

test('a kill with the last gun wins instead of promoting', () => {
  const last = ARMS_RACE_LADDER.length - 1
  const levels = [{ address: 'a', level: last, kills: 30 }]
  assert.equal(armsRaceGun(last), 'awp')
  assert.deepEqual(scoreArmsRaceKill(levels, { killer: 'a', victim: 'b', knife: false }), {
    promoted: false,
    demoted: false,
    won: true
  })
  assert.equal(levels[0].level, last)
})

test('a knife kill demotes the victim but never below the first gun', () => {
  const levels = [{ address: 'b', level: 3, kills: 3 }]
  assert.equal(scoreArmsRaceKill(levels, { killer: 'a', victim: 'b', knife: true }).demoted, true)
  assert.equal(armsRaceLevel(levels, 'b'), 2)
  assert.equal(scoreArmsRaceKill(levels, { killer: 'a', victim: 'c', knife: true }).demoted, false)
  assert.equal(armsRaceLevel(levels, 'c'), 0)
})

test('suicides score nothing', () => {
  const levels = []
  assert.equal(scoreArmsRaceKill(levels, { killer: 'a', victim: 'a', knife: false }).promoted, false)
  assert.equal(armsRaceLevel(levels, 'a'), 0)
})

test('on time-out the highest level leads, kills break ties, exact ties draw', () => {
  const levels = [
    { address: 'a', level: 4, kills: 4 },
    { address: 'b', level: 4, kills: 6 },
    { address: 'c', level: 2, kills: 9 }
  ]
  assert.equal(armsRaceLeader(levels, ['a', 'b', 'c']), 'b')
  assert.equal(armsRaceLeader(levels, ['a', 'c']), 'a')
  assert.equal(armsRaceLeader([{ address: 'a', level: 1, kills: 1 }], ['a', 'z']), 'a')
  assert.equal(armsRaceLeader([], ['a', 'b']), '')
})

test('unknown synced values fall back to classic and ten minutes', () => {
  assert.equal(parseMatchMode('armsrace'), 'armsrace')
  assert.equal(parseMatchMode('classic'), 'classic')
  assert.equal(parseMatchMode('gungame'), 'armsrace')
  assert.equal(parseMatchMode(undefined), 'armsrace')
  assert.equal(parseArmsRaceMinutes(15), 15)
  assert.equal(parseArmsRaceMinutes(7), 10)
})

test('arms race lets anyone but yourself be hurt; classic keeps teams', () => {
  const a = { address: 'a', team: 1 },
    mate = { address: 'b', team: 1 },
    enemy = { address: 'c', team: 2 }
  assert.equal(canDamage(true, a, mate), true)
  assert.equal(canDamage(true, a, enemy), true)
  assert.equal(canDamage(true, a, a), false)
  assert.equal(canDamage(false, a, mate), false)
  assert.equal(canDamage(false, a, enemy), true)
})

test('a respawn picks the spawn farthest from every living player', () => {
  const spawns = [
    { x: 0, z: 0 },
    { x: 50, z: 0 },
    { x: 100, z: 0 }
  ]
  assert.equal(farthestSpawn(spawns, [{ x: 0, z: 1 }]), 2)
  assert.equal(farthestSpawn(spawns, [{ x: 100, z: 1 }]), 0)
  assert.equal(
    farthestSpawn(spawns, [
      { x: 0, z: 0 },
      { x: 100, z: 0 }
    ]),
    1
  )
  assert.equal(farthestSpawn(spawns, [], 1), 1)
})
