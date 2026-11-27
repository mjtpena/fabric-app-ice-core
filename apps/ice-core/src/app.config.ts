/**
 * App configuration. JSX-free so tools/seed-fabric.mjs can load it in Node.
 */
import type { Persona } from '@x10/shared/identity';
import type { AppConfig } from '@x10/shared/runtime';

import { defs, type Schema } from './model';
import { seed } from './seed';

export const personas: Persona[] = [
  {
    sub: 'demo-referee',
    name: 'Dr. Hannah Lindqvist',
    email: 'hannah.lindqvist@example.com',
    isAdmin: true,
    role: 'Referee',
  },
  {
    sub: 'demo-participant',
    name: 'Samir Patel',
    email: 'samir.patel@example.com',
    isAdmin: false,
    role: 'Participant',
  },
  {
    sub: 'demo-returning',
    name: 'Maya Chen',
    email: 'maya.chen@example.com',
    isAdmin: false,
    role: 'Returning (Provisional)',
  },
];

/** 24x24 ice-core cylinder with strata bands and a central baseline collar ring. */
export const logoPaths: string[] = [
  'M8 3.5h8a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 19V5A1.5 1.5 0 0 1 8 3.5Z',
  'M6.5 8.5h11',
  'M4.5 12h15',
  'M6.5 15.5h11',
];

export const config: AppConfig<Schema> = {
  appId: 'ice-core',
  title: 'Ice Core',
  tagline: 'Baseline-fair fitness challenge',
  accent: 'cyan',
  logoPaths,
  defs,
  personas,
  seed,
  nav: [
    { to: '/', label: 'Core Rack', end: true },
    { to: '/log', label: 'Field Log' },
    { to: '/lab', label: 'Core Lab' },
    { to: '/referee', label: 'Referee Desk' },
    { to: '/teams', label: 'Team Rack' },
    { to: '/sheet', label: 'Baseline Sheet' },
    { to: '/about', label: 'About' },
  ],
};
