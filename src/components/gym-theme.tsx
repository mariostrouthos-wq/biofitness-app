import { DEFAULT_GYM, isLight, type Gym } from "@/lib/gym";

// How much of the gym colour each shade gets: lighter shades mix it with white, darker ones with black.
const LIGHT: [number, number][] = [[50, 7], [100, 15], [200, 30], [300, 50], [400, 70], [500, 88]];
const DARK: [number, number][] = [[700, 80], [800, 65], [900, 50], [950, 30]];

/**
 * Paints the member pages in the gym's own colour: the green ("emerald") shades used by buttons,
 * links and cards are replaced by shades of the gym colour. BioFitness (the default green) stays as it is.
 */
export function GymTheme({ gym }: { gym: Gym }) {
  const c = gym.color;
  if (!/^#[0-9a-fA-F]{6}$/.test(c) || c.toLowerCase() === DEFAULT_GYM.color) return null;
  // A light colour (e.g. yellow) is darkened for buttons, so white text on it stays readable.
  const base = isLight(c) ? `color-mix(in oklab, ${c} 60%, black)` : c;
  const vars = [
    `--gym:${c}`,
    `--color-emerald-600:${base}`,
    ...LIGHT.map(([k, p]) => `--color-emerald-${k}:color-mix(in oklab, ${c} ${p}%, white)`),
    ...DARK.map(([k, p]) => `--color-emerald-${k}:color-mix(in oklab, ${base} ${p}%, black)`),
  ];
  return <style>{`:root{${vars.join(";")}}`}</style>;
}
