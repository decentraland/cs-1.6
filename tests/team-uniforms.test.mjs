import assert from 'node:assert/strict'
import { test } from 'node:test'
import { TEAM_UNIFORMS, teamUniform } from '../src/team-uniform-rules.ts'

const skin = { r: 0.8, g: 0.6, b: 0.5 }
const hair = { r: 0.1, g: 0.1, b: 0.1 }

test('each playing side wears its own outfit and keeps the profile body and colours', () => {
  const t = teamUniform(1, {
    bodyShapeUrn: 'urn:decentraland:off-chain:base-avatars:BaseFemale',
    skinColor: skin,
    hairColor: hair
  })
  const ct = teamUniform(2, { bodyShapeUrn: 'urn:decentraland:off-chain:base-avatars:basemale', skinColor: skin })
  assert.deepEqual(t.wearables, TEAM_UNIFORMS[1])
  assert.deepEqual(ct.wearables, TEAM_UNIFORMS[2])
  assert.equal(t.bodyShape, 'urn:decentraland:off-chain:base-avatars:BaseFemale')
  assert.equal(ct.bodyShape, 'urn:decentraland:off-chain:base-avatars:BaseMale')
  assert.equal(t.skinColor, skin)
  assert.equal(t.hairColor, hair)
  assert.notEqual(t.key, ct.key)
})

test('spectators and players whose profile has not loaded keep their own look', () => {
  assert.equal(teamUniform(0, { bodyShapeUrn: 'urn:decentraland:off-chain:base-avatars:BaseMale' }), undefined)
  assert.equal(teamUniform(1, undefined), undefined)
})

test('the write key changes only when the look changes', () => {
  const profile = { bodyShapeUrn: 'urn:decentraland:off-chain:base-avatars:BaseMale', skinColor: skin }
  assert.equal(teamUniform(1, profile).key, teamUniform(1, { ...profile, skinColor: { ...skin } }).key)
  assert.notEqual(teamUniform(1, profile).key, teamUniform(1, { ...profile, skinColor: hair }).key)
})
