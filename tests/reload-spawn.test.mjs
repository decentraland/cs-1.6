import assert from 'node:assert/strict'
import { test } from 'node:test'
import { combatClient } from './helpers/combat-client.mjs'

const resyncs = (game) => game.sent.filter((event) => event.type === 'resync').map((event) => event.data)
const frames = (game, from, to) => {
  for (let now = from; now <= to; now += 0.5) {
    game.state.now = now
    for (const system of game.systems) system(0.5)
  }
}

test('a page reload that re-seats a living player without a spawn asks the server to resend it', () => {
  const game = combatClient({ spawnedRound: 0 })
  frames(game, 10, 12)
  assert.deepEqual(resyncs(game), [{ missedSpawn: true }])
  frames(game, 12.5, 14)
  assert.equal(resyncs(game).length, 1, 'retries wait five seconds')
})

test('a spawned player, a spectator and a dead player do not ask for a spawn', () => {
  const spawned = combatClient()
  frames(spawned, 10, 12)
  assert.deepEqual(resyncs(spawned), [])

  const spectator = combatClient({ spawnedRound: 0 })
  spectator.match.roster[0].team = 0
  frames(spectator, 10, 12)
  assert.deepEqual(resyncs(spectator), [])

  const dead = combatClient({ spawnedRound: 0 })
  dead.component('Dead').create(512, {})
  frames(dead, 10, 12)
  assert.deepEqual(resyncs(dead), [])
})
