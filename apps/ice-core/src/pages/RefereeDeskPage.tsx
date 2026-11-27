import { useCallback, useState } from 'react';
import { useApp } from '@x10/shared/runtime';
import { useAsync, usePolling } from '@x10/shared/lib';
import {
  Badge,
  Button,
  Callout,
  Card,
  DataState,
  EmptyState,
  InlineError,
  Input,
  PageHeader,
  Section,
  Stat,
  StatStrip,
} from '@x10/shared/ui';

import type { RulingOutcome, Schema } from '../model';
import { loadIceCoreSnapshot, submitRuling } from '../domain/core';

export function RefereeDeskPage() {
  const { store, me } = useApp<Schema>();
  const loader = useCallback(() => loadIceCoreSnapshot(store), [store]);
  const state = useAsync(loader, [loader]);
  usePolling(state.reload, 5000);

  const snapshot = state.data ?? null;
  const [notesByLog, setNotesByLog] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const pending = snapshot?.flaggedQueue.filter((f) => f.ruling == null) ?? [];
  const ruled = snapshot?.flaggedQueue.filter((f) => f.ruling != null) ?? [];

  const handleRule = async (dayLogId: string, outcome: RulingOutcome) => {
    if (!snapshot) return;
    setErr(null);
    setBusyId(dayLogId);
    try {
      await submitRuling(store, me, {
        challengeId: snapshot.challenge.id,
        dayLogId,
        outcome,
        note: notesByLog[dayLogId] ?? '',
      });
      await state.reload();
    } catch (ex) {
      setErr(ex instanceof Error ? ex.message : 'Unable to record ruling.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
      <PageHeader
        title="Referee Desk"
        subtitle={me.isAdmin ? 'Referee review queue · immutable rulings' : 'Read-only view · Referee persona required to rule'}
      />

      {!me.isAdmin && (
        <Callout tone="info" title="Participant view">
          Switch to the Referee persona to clear or reject flagged dust-band days.
        </Callout>
      )}

      {err && <InlineError error={err} />}

      <DataState state={state}>
        {(snap) => {
          if (!snap) return null;
          return (
            <>
              <StatStrip>
                <Stat label="Pending rulings" value={String(pending.length)} hint="Dust bands awaiting review" />
                <Stat
                  label="Implausible (>60k / >200 spm)"
                  value={String(pending.filter((f) => f.plausibility.flag === 'implausible').length)}
                  hint="Scoring 0 until cleared"
                />
                <Stat
                  label="Robust spikes (>5×MAD)"
                  value={String(pending.filter((f) => f.plausibility.flag === 'spike').length)}
                  hint="Capped at 15 pts until cleared"
                />
                <Stat label="Ruled decisions" value={String(ruled.length)} hint="Immutable audit log" />
              </StatStrip>

              <Section title="Awaiting ruling">
                {pending.length === 0 ? (
                  <EmptyState title="Queue clear">All flagged dust-band days have been ruled.</EmptyState>
                ) : (
                  <div className="space-y-4">
                    {pending.map((item) => (
                      <Card key={item.log.id} data-testid={`flag-card-${item.log.id}`}>
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-base font-semibold text-fg">{item.participant.personName}</h3>
                              <Badge tone={item.plausibility.flag === 'implausible' ? 'bad' : 'warn'}>
                                {item.plausibility.flag === 'implausible' ? 'Implausible (0 pts)' : 'Spike (capped 15 pts)'}
                              </Badge>
                              <span className="font-mono text-xs text-muted">
                                Day {item.dayIndex} · {item.log.day.slice(0, 10)} · {item.participant.team}
                              </span>
                            </div>
                            <p className="mt-1.5 text-sm text-fg">{item.plausibility.reason}</p>
                          </div>

                          <div className="text-right font-mono text-xs">
                            <div className="text-fg font-semibold">
                              {item.currentPoints.toFixed(1)} → {item.pointsIfCleared.toFixed(1)} pts if cleared
                            </div>
                            <div className="text-muted">Baseline {item.baseline.toLocaleString()} steps</div>
                          </div>
                        </div>

                        <div className="mt-3 grid grid-cols-2 gap-3 rounded-lg bg-surface-2 p-3 font-mono text-xs sm:grid-cols-4">
                          <div>
                            <div className="text-muted">Logged steps</div>
                            <div className="font-semibold text-fg">{item.log.value.toLocaleString()}</div>
                          </div>
                          <div>
                            <div className="text-muted">Active min / pace</div>
                            <div className="font-semibold text-fg">
                              {item.log.activeMinutes ?? '—'}m ({item.plausibility.stepsPerMinute ?? '—'} spm)
                            </div>
                          </div>
                          <div>
                            <div className="text-muted">Personal median</div>
                            <div className="font-semibold text-fg">
                              {item.plausibility.personMedian?.toLocaleString() ?? '—'}
                            </div>
                          </div>
                          <div>
                            <div className="text-muted">Median + 5×MAD</div>
                            <div className="font-semibold text-fg">
                              {item.plausibility.spikeThreshold?.toLocaleString() ?? '—'}
                            </div>
                          </div>
                        </div>

                        {me.isAdmin && (
                          <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                            <Input
                              aria-label={`Ruling note for ${item.participant.personName}`}
                              placeholder="Optional evidence note (e.g. verified GPX trace, watch dryer)…"
                              value={notesByLog[item.log.id] ?? ''}
                              onChange={(e) =>
                                setNotesByLog((prev) => ({ ...prev, [item.log.id]: e.target.value }))
                              }
                              className="flex-1"
                            />
                            <div className="flex items-center gap-2">
                              <Button
                                variant="primary"
                                disabled={busyId === item.log.id}
                                onClick={() => handleRule(item.log.id, 'cleared')}
                              >
                                Clear day
                              </Button>
                              <Button
                                variant="danger"
                                disabled={busyId === item.log.id}
                                onClick={() => handleRule(item.log.id, 'rejected')}
                              >
                                Reject
                              </Button>
                            </div>
                          </div>
                        )}
                      </Card>
                    ))}
                  </div>
                )}
              </Section>

              {ruled.length > 0 && (
                <Section title="Completed rulings">
                  <div className="space-y-2.5">
                    {ruled.map((item) => (
                      <Card key={item.log.id}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-fg">{item.participant.personName}</span>
                            <Badge tone={item.ruling?.outcome === 'cleared' ? 'ok' : 'bad'}>
                              {item.ruling?.outcome === 'cleared' ? 'Cleared' : 'Rejected'}
                            </Badge>
                            <span className="font-mono text-xs text-muted">
                              Day {item.dayIndex} · {item.log.value.toLocaleString()} steps
                            </span>
                          </div>
                          <span className="font-mono text-xs font-semibold text-fg">
                            Awarded {item.currentPoints.toFixed(1)} pts
                          </span>
                        </div>
                        {item.ruling?.note && (
                          <p className="mt-1.5 text-xs text-muted">Note: {item.ruling.note}</p>
                        )}
                      </Card>
                    ))}
                  </div>
                </Section>
              )}
            </>
          );
        }}
      </DataState>
    </div>
  );
}
