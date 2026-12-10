const BASE = 'urn:decentraland:off-chain:base-avatars:'
const MALE = BASE + 'BaseMale'
const FEMALE = BASE + 'BaseFemale'

// Free base-avatar catalog items; each one ships models for both body shapes.
export const TEAM_UNIFORMS: Record<1 | 2, readonly string[]> = {
  1: ['short_hair', 'black_jacket', 'distressed_black_Jeans', 'sport_black_shoes', 'red_bandana', 'black_glove'].map(
    (item) => BASE + item
  ),
  2: ['short_hair', 'f_blue_jacket', 'elegant_blue_trousers', 'sport_blue_shoes', 'blue_bandana', 'black_glove'].map(
    (item) => BASE + item
  )
}

interface Color {
  r: number
  g: number
  b: number
}

export interface ProfileLook {
  bodyShapeUrn: string
  skinColor?: Color
  hairColor?: Color
  eyesColor?: Color
}

export interface UniformShape {
  key: string
  bodyShape: string
  skinColor?: Color
  hairColor?: Color
  eyeColor?: Color
  wearables: string[]
}

const colorKey = (color: Color | undefined) =>
  color ? [color.r, color.g, color.b].map((value) => value.toFixed(3)).join('/') : '-'

// Some explorers replace the whole avatar with the scene shape, so the profile body and colours are copied in.
export function teamUniform(team: number, profile: ProfileLook | undefined): UniformShape | undefined {
  if ((team !== 1 && team !== 2) || !profile) return undefined
  const bodyShape = profile.bodyShapeUrn.toLowerCase().endsWith(':basefemale') ? FEMALE : MALE
  return {
    key: [team, bodyShape, colorKey(profile.skinColor), colorKey(profile.hairColor), colorKey(profile.eyesColor)].join(
      '|'
    ),
    bodyShape,
    skinColor: profile.skinColor,
    hairColor: profile.hairColor,
    eyeColor: profile.eyesColor,
    wearables: [...TEAM_UNIFORMS[team]]
  }
}
