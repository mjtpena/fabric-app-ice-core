import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { Badge, FloatingPanel, IconButton } from '@x10/shared/ui';

import type { ParticipantCore } from '../domain/rules';

export interface CoreInspectorProps {
  core: ParticipantCore;
  daysElapsed: number;
  onClose(): void;
}

const STRATUM_LABEL: Record<string, string> = {
  'blue-white': 'Above baseline',
  clear: 'At baseline',
  cloudy: 'Below baseline',
  dust: 'Flagged band',
  'air-gap': 'Missing day',
};

const STRATUM_COLOR: Record<string, string> = {
  'blue-white': 'bg-accent-9',
  clear: 'bg-accent-6',
  cloudy: 'bg-muted/40',
  dust: 'bg-bad',
  'air-gap': 'border border-dashed border-muted/60 bg-transparent',
};

/**
 * Magnified lab tube inspector shown when a participant's ice core is selected.
 */
export function CoreInspector({ core, daysElapsed, onClose }: CoreInspectorProps) {
  return (
    <FloatingPanel
      className="pointer-events-auto w-[300px] max-w-[calc(100vw-2rem)] p-3.5"
      data-testid="core-inspector"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold text-fg">{core.participant.personName}</h2>
            {core.pendingFlagCount > 0 && <Badge tone="bad">{core.pendingFlagCount} flag</Badge>}
            {core.baseline.provisional && <Badge tone="info">Provisional</Badge>}
          </div>
          <p className="mt-0.5 text-xs text-muted">
            {core.participant.team} · Baseline {core.baseline.baseline.toLocaleString()} steps
          </p>
        </div>
        <IconButton label="Close core inspector" icon={<X className="h-3.5 w-3.5" />} size="sm" onClick={onClose} />
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 border-y border-line py-2 text-center font-mono text-xs">
        <div>
          <div className="text-fg font-semibold">{core.totalPoints.toFixed(1)}</div>
          <div className="text-[10px] text-muted">Total pts</div>
        </div>
        <div>
          <div className="text-fg font-semibold">{core.dailyAverage.toFixed(1)}</div>
          <div className="text-[10px] text-muted">Pts / day</div>
        </div>
        <div>
          <div className="text-fg font-semibold">{core.currentStreak}d</div>
          <div className="text-[10px] text-muted">Streak</div>
        </div>
      </div>

      {/* Magnified ice core strata list (newest day at top) */}
      <div className="mt-2.5 max-h-[210px] space-y-1 overflow-y-auto pr-1">
        {[...core.days].reverse().map((d) => (
          <div
            key={d.dayKey}
            className="flex items-center justify-between gap-2 rounded-md px-1.5 py-1 text-xs hover:bg-surface-2"
          >
            <div className="flex items-center gap-2">
              <span
                className={`inline-block h-2.5 w-4 rounded-xs ${STRATUM_COLOR[d.stratum]}`}
                title={STRATUM_LABEL[d.stratum]}
              />
              <span className="font-mono text-[11px] text-muted">
                D{String(d.dayIndex).padStart(2, '0')} · {d.dayKey.slice(5)}
              </span>
            </div>
            <div className="flex items-center gap-2 font-mono text-[11px]">
              <span className="text-muted">
                {d.log ? `${d.log.value.toLocaleString()}` : 'air gap'}
              </span>
              <span className={d.awaitingRuling ? 'font-semibold text-bad' : 'font-semibold text-fg'}>
                {d.points.toFixed(1)}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-2.5 flex items-center justify-between border-t border-line pt-2 text-xs">
        <span className="text-muted">
          Normal line: {(daysElapsed * 10).toFixed(0)} pts
        </span>
        <div className="flex items-center gap-3">
          {core.pendingFlagCount > 0 && (
            <Link to="/referee" className="font-medium text-accent-11 hover:underline">
              Referee desk →
            </Link>
          )}
          <Link to="/lab" className="font-medium text-accent-11 hover:underline">
            Core lab →
          </Link>
        </div>
      </div>
    </FloatingPanel>
  );
}
