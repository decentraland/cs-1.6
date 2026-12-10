import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compile } from './compile.mjs'

const load = compile('hold-pose-rules', 'weapon-profiles')
const { holdPose } = load('hold-pose-rules')
const { GUNS, KNIFE } = load('weapon-profiles')

const live = { alive: true, armed: true, bombSelected: false }

test('pistols are held one-handed and every other gun two-handed', () => {
  assert.equal(holdPose({ ...live, weapon: GUNS.glock18 }), 'pistol')
  assert.equal(holdPose({ ...live, weapon: GUNS.deagle }), 'pistol')
  assert.equal(holdPose({ ...live, weapon: GUNS.mp5 }), 'rifle')
  assert.equal(holdPose({ ...live, weapon: GUNS.awp }), 'rifle')
})

test('the knife, C4, death and a stopped round drop the pose', () => {
  assert.equal(holdPose({ ...live, weapon: KNIFE }), undefined)
  assert.equal(holdPose({ ...live, weapon: GUNS.ak47, bombSelected: true }), undefined)
  assert.equal(holdPose({ ...live, weapon: GUNS.ak47, alive: false }), undefined)
  assert.equal(holdPose({ ...live, weapon: GUNS.ak47, armed: false }), undefined)
})
