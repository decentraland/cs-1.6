import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compile } from './compile.mjs'

const load = compile('kill-prediction-rules')
const { KillPrediction, CONFIRM_GRACE_SECONDS, ANSWER_TIMEOUT_SECONDS } = load('kill-prediction-rules')

test('a kill shows on the shot whose unconfirmed damage empties the victim', () => {
  const prediction = new KillPrediction()
  assert.equal(prediction.hit(1, 'bob', 54, 100, 0), false)
  assert.equal(prediction.killed('bob'), false)
  assert.equal(prediction.hit(2, 'bob', 54, 100, 0.1), true)
  assert.equal(prediction.killed('bob'), true)
})

test('confirmed damage counts once whether the synced health lands before or after the reply', () => {
  const healthFirst = new KillPrediction()
  healthFirst.hit(1, 'bob', 54, 100, 0)
  assert.equal(healthFirst.health('bob', 46), 46, 'synced health already carries the unanswered shot')
  healthFirst.confirm(1, 0.1)
  assert.equal(healthFirst.hit(2, 'bob', 30, 46, 0.2), false)
  assert.equal(healthFirst.health('bob', 46), 16)
  assert.equal(healthFirst.hit(3, 'bob', 20, 46, 0.25), true)

  const replyFirst = new KillPrediction()
  replyFirst.hit(1, 'bob', 54, 100, 0)
  replyFirst.confirm(1, 0.1)
  assert.equal(replyFirst.health('bob', 100), 46)
  assert.equal(replyFirst.hit(2, 'bob', 30, 100, 0.15), false)
  assert.equal(replyFirst.health('bob', 46), 16)
})

test('a rejected killing shot stands the victim back up', () => {
  const prediction = new KillPrediction()
  prediction.hit(1, 'bob', 120, 100, 0)
  assert.deepEqual(prediction.reject(1), ['bob'])
  assert.equal(prediction.killed('bob'), false)
  assert.equal(prediction.health('bob', 100), 100)
})

test('a kill the server confirmed without the death falls back after the grace', () => {
  const prediction = new KillPrediction()
  prediction.hit(1, 'bob', 120, 100, 0)
  prediction.confirm(1, 0.2)
  assert.deepEqual(prediction.expire(0.2 + CONFIRM_GRACE_SECONDS / 2), [])
  assert.deepEqual(prediction.expire(0.2 + CONFIRM_GRACE_SECONDS + 0.01), ['bob'])
  assert.equal(prediction.killed('bob'), false)
})

test('an unanswered kill falls back and the server death settles one for good', () => {
  const prediction = new KillPrediction()
  prediction.hit(1, 'bob', 120, 100, 0)
  prediction.hit(2, 'amy', 120, 100, 0)
  prediction.settle('amy')
  assert.deepEqual(prediction.expire(ANSWER_TIMEOUT_SECONDS + 0.01), ['bob'])
  assert.equal(prediction.killed('amy'), false)
})

test('unanswered hits stop counting after the timeout', () => {
  const prediction = new KillPrediction()
  prediction.hit(1, 'bob', 54, 100, 0)
  prediction.expire(ANSWER_TIMEOUT_SECONDS + 0.01)
  assert.equal(prediction.health('bob', 100), 100)
})
