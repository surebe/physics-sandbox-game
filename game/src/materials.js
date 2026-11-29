// The material table: every part in Tumbleworks is made of one of these, and the material alone
// decides its density (so its weight), how hard it grips, how much it bounces, and how the
// renderer paints it. Players learn the combinations: rubber bounces, ice slides, stone holds
// a tower down, wood is the all-rounder, a balloon pulls against gravity.

export const MATERIALS = {
  wood: {
    label: 'Wood',
    density: 0.0011,
    friction: 0.62,
    restitution: 0.08,
    base: '#b07a3f',
    dark: '#7d5225',
    light: '#d09a58',
  },
  stone: {
    label: 'Stone',
    density: 0.0026,
    friction: 0.85,
    restitution: 0.02,
    base: '#8d9299',
    dark: '#5d6167',
    light: '#b4b9bf',
  },
  rubber: {
    label: 'Rubber',
    density: 0.0009,
    friction: 0.95,
    restitution: 0.82,
    base: '#e05252',
    dark: '#a83232',
    light: '#f08383',
  },
  ice: {
    label: 'Ice',
    density: 0.001,
    friction: 0.05,
    restitution: 0.12,
    base: '#a8d8ea',
    dark: '#6fb3d1',
    light: '#e3f4fb',
  },
  metal: {
    label: 'Metal',
    density: 0.0034,
    friction: 0.42,
    restitution: 0.18,
    base: '#7f8c9b',
    dark: '#525d6b',
    light: '#aeb9c6',
  },
  balloon: {
    label: 'Balloon',
    density: 0.00012,
    friction: 0.4,
    restitution: 0.55,
    base: '#9b59d0',
    dark: '#6d34a0',
    light: '#c491ec',
  },
};

/** The material record for a name, wood when the name is unknown. */
export function materialOf(name) {
  return MATERIALS[name] ?? MATERIALS.wood;
}
