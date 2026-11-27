import type { ThemeColors } from '@x10/shared/ui';

export interface IcePalette {
  dark: boolean;
  bgTop: string;
  bgBottom: string;
  floorColor: string;
  steelFrame: string;
  steelBright: string;
  baselineRing: string;
  clearIce: string;
  blueWhiteIce: string;
  cloudyIce: string;
  dustBand: string;
  airGap: string;
  accent: string;
  warn: string;
  bad: string;
  ok: string;
  info: string;
  fg: string;
  muted: string;
  surface: string;
  line: string;
  teamColors: Record<string, string>;
}

/**
 * Cold-room glaciology palette derived from semantic theme tokens.
 * Designed for both crisp arctic light mode and deep polar dark mode.
 * Avoids red+green pairings; uses glacial cyan, cobalt, silver, slate, and volcanic ash.
 */
export function buildIcePalette(colors: ThemeColors): IcePalette {
  const dark = colors.dark;
  return {
    dark,
    bgTop: dark ? '#0b1622' : '#eaf4f8',
    bgBottom: dark ? '#060c14' : '#d5e6ef',
    floorColor: dark ? '#0f1e2e' : '#cfe2ec',
    steelFrame: dark ? '#4b647a' : '#647d92',
    steelBright: dark ? '#9fb8cc' : '#3a5368',
    baselineRing: dark ? '#d7e6f2' : '#1e3a4c',
    clearIce: dark ? '#7fd4e6' : '#69bfd4',
    blueWhiteIce: dark ? '#ccf4ff' : '#1696b8',
    cloudyIce: dark ? '#5b7285' : '#94aab9',
    dustBand: dark ? '#b85c38' : '#8c3b22',
    airGap: dark ? '#132233' : '#c6d8e3',
    accent: colors.accent[9] || (dark ? '#22d3ee' : '#0891b2'),
    warn: colors.warn || (dark ? '#f59e0b' : '#d97706'),
    bad: colors.bad || (dark ? '#f43f5e' : '#e11d48'),
    ok: colors.ok || (dark ? '#38bdf8' : '#0284c7'),
    info: colors.info || (dark ? '#38bdf8' : '#0284c7'),
    fg: dark ? '#e6f1f8' : '#0f2230',
    muted: colors.muted || (dark ? '#90a7b8' : '#526a7c'),
    surface: colors.surface || (dark ? '#0f1b27' : '#ffffff'),
    line: colors.line || (dark ? '#1f3347' : '#cbdce6'),
    teamColors: {
      'Borealis Lab': dark ? '#38bdf8' : '#0284c7',
      'Glacier Ridge': dark ? '#2dd4bf' : '#0d9488',
      'Drift Station': dark ? '#818cf8' : '#4f46e5',
      'Firn Watch': dark ? '#c084fc' : '#7c3aed',
    },
  };
}
