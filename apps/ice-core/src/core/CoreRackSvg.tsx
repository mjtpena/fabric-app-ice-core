import { useMemo } from 'react';
import { useThemeColors } from '@x10/shared/ui';

import type { IceCoreSnapshot } from '../domain/core';
import type { EvaluatedDay, ParticipantCore } from '../domain/rules';
import type { CoreLens } from '../domain/today';
import { buildIcePalette, type IcePalette } from './theme';

export interface CoreRackSvgProps {
  snapshot: IceCoreSnapshot;
  lens: CoreLens;
  focusSub: string | null;
  label: string;
  onPickCore(personSub: string | null): void;
}

function segmentFill(day: EvaluatedDay, core: ParticipantCore, lens: CoreLens, p: IcePalette): { fill: string; opacity: number; dashed?: boolean } {
  if (!day.log) {
    return { fill: p.airGap, opacity: 0.35, dashed: true };
  }
  if (lens === 'flags') {
    if (day.stratum === 'dust') return { fill: p.dustBand, opacity: 0.96 };
    return { fill: p.cloudyIce, opacity: 0.3 };
  }
  if (lens === 'team') {
    const tc = p.teamColors[core.participant.team] ?? p.accent;
    return { fill: tc, opacity: day.stratum === 'dust' ? 0.95 : 0.8 };
  }
  if (lens === 'streak') {
    const strong = core.currentStreak >= 4;
    return { fill: strong ? p.blueWhiteIce : p.cloudyIce, opacity: strong ? 0.9 : 0.55 };
  }
  if (lens === 'ratio') {
    if (day.stratum === 'dust') return { fill: p.dustBand, opacity: 0.96 };
    if (day.ratio >= 1.25) return { fill: p.blueWhiteIce, opacity: 0.92 };
    if (day.ratio >= 0.95) return { fill: p.clearIce, opacity: 0.84 };
    return { fill: p.cloudyIce, opacity: 0.65 };
  }
  switch (day.stratum) {
    case 'blue-white':
      return { fill: p.blueWhiteIce, opacity: 0.92 };
    case 'clear':
      return { fill: p.clearIce, opacity: 0.84 };
    case 'cloudy':
      return { fill: p.cloudyIce, opacity: 0.7 };
    case 'dust':
      return { fill: p.dustBand, opacity: 0.96 };
    default:
      return { fill: p.airGap, opacity: 0.3, dashed: true };
  }
}

/**
 * Complete no-WebGL SVG column chart of stacked ice-core strata.
 * Shares the exact same encodings as the Three.js cold-room rack:
 * segment height = daily points, clear/blue-white/cloudy/dust-band/air-gap layers,
 * steel baseline ring at daysElapsed × 10 pts, grouped by team shelf.
 */
export function CoreRackSvg({ snapshot, lens, focusSub, label, onPickCore }: CoreRackSvgProps) {
  const colors = useThemeColors();
  const palette = useMemo(() => buildIcePalette(colors), [colors]);

  const width = 920;
  const height = 540;
  const padX = 48;
  const shelfBaseY = 448;
  const maxCoreHeight = 290;
  const maxPossiblePts = snapshot.daysElapsed * 20;
  const ptScale = maxCoreHeight / Math.max(120, maxPossiblePts);
  const baselineY = shelfBaseY - snapshot.daysElapsed * 10 * ptScale;

  // Lay out all 18 cores across 4 team shelves side-by-side with clear shelf dividers
  const layout = useMemo(() => {
    const totalCores = snapshot.cores.length;
    const teamGaps = Math.max(0, snapshot.teams.length - 1) * 28;
    const usableW = width - padX * 2 - teamGaps;
    const colStep = usableW / Math.max(1, totalCores);
    const colW = Math.min(34, Math.max(18, colStep * 0.68));

    const shelves: {
      team: string;
      score: number;
      xStart: number;
      xEnd: number;
      color: string;
      cols: { core: ParticipantCore; cx: number }[];
    }[] = [];

    let cursorX = padX;
    for (const t of snapshot.teams) {
      const xStart = cursorX;
      const cols: { core: ParticipantCore; cx: number }[] = [];
      for (const core of t.members) {
        cols.push({ core, cx: cursorX + colStep / 2 });
        cursorX += colStep;
      }
      const xEnd = cursorX;
      shelves.push({
        team: t.team,
        score: t.score,
        xStart,
        xEnd,
        color: palette.teamColors[t.team] ?? palette.accent,
        cols,
      });
      cursorX += 28;
    }

    return { shelves, colW };
  }, [snapshot, palette]);

  return (
    <div
      className="flex h-full w-full items-center justify-center px-3 pt-20 pb-14 md:w-[calc(100%-var(--side-w,0px))] md:px-6"
      data-testid="ice-core-svg"
      data-renderer="svg"
    >
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-full max-h-[560px] w-full max-w-[960px]"
        role="img"
        aria-label={label}
      >
        <defs>
          <linearGradient id="ice-core-tube-gloss" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#ffffff" stopOpacity={palette.dark ? 0.16 : 0.35} />
            <stop offset="35%" stopColor="#ffffff" stopOpacity={0.04} />
            <stop offset="100%" stopColor="#000000" stopOpacity={palette.dark ? 0.18 : 0.08} />
          </linearGradient>
        </defs>

        {/* Horizontal baseline reference wire across all shelves ("your normal") */}
        <line
          x1={padX - 10}
          y1={baselineY}
          x2={width - padX + 10}
          y2={baselineY}
          stroke={palette.baselineRing}
          strokeWidth={1.5}
          strokeDasharray="6 4"
          opacity={0.75}
        />
        <text
          x={padX - 8}
          y={baselineY - 7}
          fill={palette.fg}
          fontSize={10.5}
          fontWeight={600}
          fontFamily="ui-monospace, monospace"
        >
          NORMAL ({snapshot.daysElapsed * 10} PTS)
        </text>

        {/* Team shelves & stacked ice cores */}
        {layout.shelves.map((shelf) => (
          <g key={shelf.team}>
            {/* Brushed steel shelf bar */}
            <rect
              x={shelf.xStart + 2}
              y={shelfBaseY + 2}
              width={Math.max(20, shelf.xEnd - shelf.xStart - 4)}
              height={7}
              rx={3}
              fill={palette.steelFrame}
              opacity={0.85}
            />
            <rect
              x={shelf.xStart + 2}
              y={shelfBaseY + 8}
              width={Math.max(20, shelf.xEnd - shelf.xStart - 4)}
              height={2.5}
              rx={1}
              fill={shelf.color}
            />
            <text
              x={(shelf.xStart + shelf.xEnd) / 2}
              y={shelfBaseY + 54}
              textAnchor="middle"
              fill={palette.fg}
              fontSize={11.5}
              fontWeight={600}
            >
              {shelf.team}
            </text>
            <text
              x={(shelf.xStart + shelf.xEnd) / 2}
              y={shelfBaseY + 69}
              textAnchor="middle"
              fill={palette.muted}
              fontSize={10}
              fontFamily="ui-monospace, monospace"
            >
              {shelf.score.toFixed(1)} pts/day · {shelf.cols.length} cores
            </text>

            {/* Individual participant ice cores */}
            {shelf.cols.map(({ core, cx }) => {
              const selected = focusSub === core.participant.personSub;
              const dimmed = focusSub != null && !selected;
              const x = cx - layout.colW / 2;
              let cursorY = shelfBaseY;

              const segments = core.days.map((day) => {
                const segH = day.log ? Math.max(5, day.points * ptScale) : 5;
                const y = cursorY - segH;
                cursorY = y - 1;
                return { day, y, h: segH };
              });

              const topY = Math.min(cursorY - 8, baselineY - 14);
              const sleeveH = shelfBaseY - topY;
              const initials = core.participant.personName
                .split(' ')
                .filter((part) => !part.endsWith('.'))
                .map((part) => part[0])
                .join('')
                .slice(0, 2);

              return (
                <g
                  key={core.participant.id}
                  className="cursor-pointer"
                  opacity={dimmed ? 0.42 : 1}
                  data-testid={`svg-core-${core.participant.personSub}`}
                  data-flagged={core.pendingFlagCount > 0 ? 'true' : 'false'}
                  role="button"
                  tabIndex={0}
                  aria-label={`${core.participant.personName}, ${core.totalPoints.toFixed(1)} points, ${core.pendingFlagCount} pending flags`}
                  onClick={() => onPickCore(selected ? null : core.participant.personSub)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onPickCore(selected ? null : core.participant.personSub);
                    }
                  }}
                >
                  {/* Quartz tube outline */}
                  <rect
                    x={x - 2}
                    y={topY}
                    width={layout.colW + 4}
                    height={sleeveH}
                    rx={5}
                    fill="none"
                    stroke={selected ? palette.accent : palette.steelBright}
                    strokeWidth={selected ? 2.2 : 0.9}
                    opacity={selected ? 1 : 0.45}
                  />

                  {/* Stacked day discs */}
                  {segments.map(({ day, y, h }) => {
                    const st = segmentFill(day, core, lens, palette);
                    return (
                      <rect
                        key={day.dayKey}
                        x={x}
                        y={y}
                        width={layout.colW}
                        height={h}
                        rx={1.5}
                        fill={st.fill}
                        fillOpacity={st.opacity}
                        stroke={st.dashed ? palette.muted : 'none'}
                        strokeWidth={st.dashed ? 0.7 : 0}
                        strokeDasharray={st.dashed ? '2 2' : undefined}
                        data-stratum={day.stratum}
                      />
                    );
                  })}

                  {/* Glass sheen overlay */}
                  <rect
                    x={x}
                    y={topY}
                    width={layout.colW}
                    height={sleeveH}
                    rx={3}
                    fill="url(#ice-core-tube-gloss)"
                    pointerEvents="none"
                  />

                  {/* Steel collar ring at normal baseline */}
                  <rect
                    x={x - 3.5}
                    y={baselineY - 1.5}
                    width={layout.colW + 7}
                    height={3}
                    rx={1.5}
                    fill={palette.baselineRing}
                  />

                  {/* Dust-band flag marker above tube */}
                  {core.pendingFlagCount > 0 && (
                    <circle
                      cx={cx}
                      cy={topY - 9}
                      r={4.5}
                      fill={palette.dustBand}
                      stroke={palette.surface}
                      strokeWidth={1.2}
                    />
                  )}

                  {/* Points label */}
                  <text
                    x={cx}
                    y={topY - (core.pendingFlagCount > 0 ? 18 : 7)}
                    textAnchor="middle"
                    fill={selected ? palette.accent : palette.muted}
                    fontSize={9.5}
                    fontWeight={selected ? 700 : 500}
                    fontFamily="ui-monospace, monospace"
                  >
                    {Math.round(core.totalPoints)}
                  </text>

                  {/* Participant initials below shelf */}
                  <text
                    x={cx}
                    y={shelfBaseY + 26}
                    textAnchor="middle"
                    fill={selected ? palette.accent : palette.fg}
                    fontSize={10}
                    fontWeight={selected ? 700 : 500}
                  >
                    {initials}
                  </text>
                </g>
              );
            })}
          </g>
        ))}
      </svg>
    </div>
  );
}
