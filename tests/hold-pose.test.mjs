import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compile } from './compile.mjs'

const load = compile('hold-pose-rules', 'hold-mounts', 'weapon-profiles')
const { holdMount, holdPose } = load('hold-pose-rules')
const { GUNS, KNIFE } = load('weapon-profiles')

const live = { alive: true, armed: true, bombSelected: false }

test('pistols are held one-handed, the Elites in both hands and every other gun shouldered', () => {
  assert.equal(holdPose({ ...live, weapon: GUNS.glock18 }), 'pistol')
  assert.equal(holdPose({ ...live, weapon: GUNS.deagle }), 'pistol')
  assert.equal(holdPose({ ...live, weapon: GUNS.elite }), 'dual')
  assert.equal(holdPose({ ...live, weapon: GUNS.mp5 }), 'rifle')
  assert.equal(holdPose({ ...live, weapon: GUNS.awp }), 'rifle')
})

test('the knife, C4, death and a stopped round drop the pose', () => {
  assert.equal(holdPose({ ...live, weapon: KNIFE }), undefined)
  assert.equal(holdPose({ ...live, weapon: GUNS.ak47, bombSelected: true }), undefined)
  assert.equal(holdPose({ ...live, weapon: GUNS.ak47, alive: false }), undefined)
  assert.equal(holdPose({ ...live, weapon: GUNS.ak47, armed: false }), undefined)
})

test('only the Elites put a gun in the left hand, and the knife is never mounted', () => {
  assert.ok(holdMount(GUNS.ak47, 'R'))
  assert.equal(holdMount(GUNS.ak47, 'L'), undefined)
  assert.ok(holdMount(GUNS.elite, 'L'))
  assert.equal(holdMount(KNIFE, 'R'), undefined)
})
