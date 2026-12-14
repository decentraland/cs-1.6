"""Author CS-style gun-hold avatar emotes and the hand mounts that seat the world guns in them.

blender -b --factory-startup -P asset-sources/avatar-poses/make_hold_emotes.py -- [--render DIR]

The base clip supplies the DCL skeleton, finger curls and idle breathing; the arms (and spine for
rifles) are re-aimed with two-bone IK and held for the whole clip. Every p_ world gun has its
origin on the original CS right wrist, so one wrist-to-wrist mount per pose fits all of them.
"""
import bpy
import json
import math
import sys
from pathlib import Path
from bpy_extras import anim_utils
from mathutils import Matrix, Quaternion, Vector

ROOT = Path(__file__).resolve().parents[2]
BASE = ROOT/'asset-sources'/'avatar-poses'/'grab_idle_right_hand.glb'
OUT = ROOT/'assets'/'animations'
MOUNTS = ROOT/'src'/'hold-mounts.ts'

FORWARD = Vector((0, -1, 0))
UP = Vector((0, 0, 1))
LEFT = Vector((1, 0, 0))
# p_ models hold the barrel pitched down in the CS hand; level it in the avatar's hand.
LEVEL = math.radians(10)
# Left arm bones mirror the right ones across X, then turn half a revolution about their own Z.
MIRROR = Matrix.Diagonal((-1, 1, 1))
FLIP = Quaternion((0, 0, 1), math.pi)
FINGERS = [f'{finger}{joint}' for finger in ['Index', 'Middle', 'Pinky', 'Ring', 'Thumb'] for joint in range(1, 5)]

POSES = {
    'pistol': {
        'twist': 0,
        'R': {'wrist': (-0.10, -0.52, 1.43), 'pole': (-0.4, 0.2, -1)},
        'L': None
    },
    'rifle': {
        'twist': math.radians(-25),
        'R': {'wrist': (-0.15, -0.16, 1.34), 'pole': (-0.5, 0.3, -1)},
        'L': {'grip': 0.30, 'pole': (0.6, 0.3, -1)}
    },
    'dual': {
        'twist': 0,
        'R': {'wrist': (-0.13, -0.45, 1.38), 'pole': (-0.6, 0.4, -1)},
        'L': {'mirror': True}
    }
}


def args():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    return Path(argv[argv.index('--render') + 1]) if '--render' in argv else None


def obj(name):
    return bpy.data.objects[name]


def update():
    bpy.context.view_layer.update()


def set_world_rotation(o, rotation):
    location, _, scale = o.matrix_world.decompose()
    keep = o.location.copy()
    o.matrix_world = Matrix.LocRotScale(location, rotation, scale)
    o.location = keep
    update()


def rotate_world(o, delta):
    set_world_rotation(o, delta @ o.matrix_world.to_quaternion())


def pos(name):
    return obj(name).matrix_world.translation.copy()


def aim(bone, child, target):
    rotate_world(obj(bone), (pos(child) - pos(bone)).rotation_difference(Vector(target) - pos(bone)))


def solve_arm(side, wrist, pole):
    arm, fore, hand = (f'Avatar_{side}Arm', f'Avatar_{side}ForeArm', f'Avatar_{side}Hand')
    shoulder, target = pos(arm), Vector(wrist)
    upper, lower = (pos(fore) - shoulder).length, (pos(hand) - pos(fore)).length
    reach = target - shoulder
    distance = min(reach.length, (upper + lower) * 0.999)
    axis = reach.normalized()
    along = (upper**2 - lower**2 + distance**2) / (2 * distance)
    bend = Vector(pole) - Vector(pole).dot(axis) * axis
    elbow = shoulder + axis * along + bend.normalized() * math.sqrt(max(upper**2 - along**2, 0))
    aim(arm, fore, elbow)
    aim(fore, hand, shoulder + axis * distance)


def orient_hand(side, fingers, thumb):
    hand = f'Avatar_{side}Hand'
    current_f = (pos(f'Avatar_{side}HandMiddle1') - pos(hand)).normalized()
    current_s = pos(f'Avatar_{side}HandIndex1') - pos(f'Avatar_{side}HandPinky1')
    target_f = Vector(fingers).normalized()

    def basis(f, s):
        s = (s - s.dot(f) * f).normalized()
        return Matrix((f, s, f.cross(s))).transposed()

    delta = (basis(target_f, Vector(thumb)) @ basis(current_f, current_s).inverted()).to_quaternion()
    rotate_world(obj(hand), delta)


def mirrored(rotation):
    return (MIRROR @ rotation.to_matrix() @ MIRROR).to_quaternion() @ FLIP


def world_rotation(name):
    return obj(name).matrix_world.to_quaternion()


def mirror_arm():
    for bone in ['Arm', 'ForeArm', 'Hand']:
        set_world_rotation(obj(f'Avatar_Left{bone}'), mirrored(world_rotation(f'Avatar_Right{bone}')))


def curl_left_fingers():
    right_hand = mirrored(world_rotation('Avatar_RightHand'))
    left_hand = world_rotation('Avatar_LeftHand')
    for finger in FINGERS:
        relative = right_hand.inverted() @ mirrored(world_rotation(f'Avatar_RightHand{finger}'))
        set_world_rotation(obj(f'Avatar_LeftHand{finger}'), left_hand @ relative)


def strip_rotation_keys(names):
    for name in names:
        data = obj(name).animation_data
        if not data or not data.action:
            continue
        bag = anim_utils.action_get_channelbag_for_slot(data.action, data.action_slot)
        for curve in [c for c in bag.fcurves if c.data_path == 'rotation_quaternion']:
            bag.fcurves.remove(curve)


def key_rotations(names, frames, action):
    for name in names:
        o = obj(name)
        data = o.animation_data or o.animation_data_create()
        if data.action != action:
            data.action = action
            data.action_slot = next((slot for slot in action.slots if slot.name_display == o.name), None) or \
                action.slots.new(id_type='OBJECT', name=o.name)
        o.rotation_mode = 'QUATERNION'
        for frame in frames:
            o.keyframe_insert('rotation_quaternion', frame=frame)


def gun_world(wrist):
    rotation = Quaternion(LEFT, -LEVEL)
    return Matrix.LocRotScale(wrist, rotation, Vector((1, 1, 1)))


def to_gltf(matrix):
    location, rotation, _ = matrix.decompose()
    return {
        'position': [round(v, 4) + 0 for v in (location.x, location.z, -location.y)],
        'rotation': [round(v, 4) + 0 for v in (rotation.x, rotation.z, -rotation.y, rotation.w)]
    }


def mount(side, gun):
    hand = obj(f'Avatar_{side}Hand').matrix_world
    location, rotation, _ = hand.decompose()
    return to_gltf(Matrix.LocRotScale(location, rotation, Vector((1, 1, 1))).inverted() @ gun)


def build(name, pose):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(BASE))
    scene = bpy.context.scene
    start, end = (int(v) for v in obj('Avatar_Hips').animation_data.action.frame_range)
    scene.frame_set(start)
    moved = ['Avatar_Spine1', 'Avatar_Spine2', 'Avatar_Neck']
    for side in ['R', 'L']:
        moved += [f'Avatar_{s}{p}' for s in ['Right' if side == 'R' else 'Left'] for p in ['Arm', 'ForeArm', 'Hand']]
    moved += [f'Avatar_LeftHand{finger}' for finger in FINGERS]
    strip_rotation_keys(moved)
    scene.frame_set(start)
    update()

    if pose['twist']:
        for spine in ['Avatar_Spine1', 'Avatar_Spine2']:
            rotate_world(obj(spine), Quaternion(UP, pose['twist'] / 2))
        rotate_world(obj('Avatar_Neck'), Quaternion(UP, -pose['twist']))

    right = pose['R']
    solve_arm('Right', right['wrist'], right['pole'])
    orient_hand('Right', FORWARD, UP)
    guns = {'R': gun_world(pos('Avatar_RightHand'))}

    left = pose['L']
    if left and 'grip' in left:
        handguard = guns['R'] @ (Quaternion(LEFT, LEVEL) @ (FORWARD * left['grip']) + Vector((0, 0, -0.015)))
        fingers = Vector((-0.55, -0.6, 0.2))
        solve_arm('Left', handguard - fingers.normalized() * 0.07 + Vector((0.03, 0, -0.03)), left['pole'])
        orient_hand('Left', fingers, Vector((0, -0.4, 1)))
        curl_left_fingers()
    elif left:
        mirror_arm()
        curl_left_fingers()
        # elite-left was exported in the CS left hand, rolled half a turn about the barrel.
        guns['L'] = gun_world(pos('Avatar_LeftHand')) @ Matrix.Rotation(math.pi, 4, 'Y')

    action = obj('Avatar_Hips').animation_data.action
    key_rotations(moved, [start, end], action)
    for other in [a for a in bpy.data.actions if a != action]:
        bpy.data.actions.remove(other)
    action.name = 'Hold_' + name.capitalize()
    mounts = {side: mount('Right' if side == 'R' else 'Left', gun) for side, gun in guns.items()}
    path = OUT/f'hold_{name}_emote.glb'
    bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB', export_animations=True,
                              export_animation_mode='ACTIONS', export_force_sampling=True)
    return mounts, guns


def render(name, guns, directory):
    scene = bpy.context.scene
    names = [o.name for o in bpy.data.objects if o.type == 'EMPTY' and o.name.startswith('Avatar_')]
    for child_name in names:
        child = obj(child_name)
        if not child.parent or not child.parent.name.startswith('Avatar_'):
            continue
        a, b = child.parent.matrix_world.translation, child.matrix_world.translation
        if (b - a).length < 1e-4:
            continue
        bpy.ops.mesh.primitive_cylinder_add(radius=0.012, depth=(b - a).length, location=(a + b) / 2)
        bpy.context.object.rotation_euler = Vector((0, 0, 1)).rotation_difference(b - a).to_euler()
    weapons = ROOT/'assets'/'scene'/'weapons'
    models = {'pistol': {'R': 'glock18'}, 'rifle': {'R': 'ak47'}, 'dual': {'R': 'elite', 'L': 'elite-left'}}[name]
    for side, gun in guns.items():
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=str(weapons/f'{models[side]}-world.glb'))
        for o in set(bpy.data.objects) - before:
            if o.parent is None:
                o.matrix_world = gun @ o.matrix_world
    camera = bpy.data.objects.new('camera', bpy.data.cameras.new('camera'))
    scene.collection.objects.link(camera)
    scene.camera = camera
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.render.resolution_x, scene.render.resolution_y = 700, 700
    scene.world = bpy.data.worlds.new('world')
    for view, location in [('front', (-0.9, -2.2, 1.45)), ('side', (-2.2, -0.25, 1.3))]:
        camera.location = location
        camera.rotation_euler = (Vector((0, -0.25, 1.25)) - Vector(location)).to_track_quat('-Z', 'Y').to_euler()
        scene.render.filepath = str(directory/f'{name}_{view}.png')
        bpy.ops.render.render(write_still=True)


def main():
    directory = args()
    result = {}
    for name, pose in POSES.items():
        mounts, guns = build(name, pose)
        result[name] = mounts
        if directory:
            render(name, guns, directory)
    body = json.dumps(result).replace('"', "'")
    MOUNTS.write_text(
        '// Generated by asset-sources/avatar-poses/make_hold_emotes.py: hand-bone mounts that seat\n'
        '// the p_ world guns in the matching hold emote.\n'
        f'export const HOLD_MOUNTS = {body} as const\n'
    )
    print('MOUNTS', json.dumps(result))


main()
