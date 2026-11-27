import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HelpCircle, Minus, Plus, RotateCcw, RotateCw } from 'lucide-react';
import { useApp } from '@x10/shared/runtime';
import { useAsync, usePolling } from '@x10/shared/lib';
import {
  Dialog,
  IconButton,
  Kbd,
  Legend,
  LensBar,
  StageMessage,
  StagePage,
  TodayPanel,
  useHotkeys,
  useIsDesktop,
  useReducedMotion,
  useThemeColors,
  ViewAsSwitch,
  ViewToggle,
  supportsWebGL,
  type LegendItem,
  type LensOption,
} from '@x10/shared/ui';

import type { Schema } from '../model';
import { loadIceCoreSnapshot } from '../domain/core';
import { buildTodayItems, type CoreLens, type CoreRole, type CoreTodayItem } from '../domain/today';
import { CoreInspector } from '../core/CoreInspector';
import { CoreRackList } from '../core/CoreRackList';
import { CoreRackSvg } from '../core/CoreRackSvg';
import type { CoreRackApi } from '../core/CoreRackCanvas';
import { buildIcePalette } from '../core/theme';

const CoreRackCanvas = lazy(() => import('../core/CoreRackCanvas'));

const LENSES: LensOption<CoreLens>[] = [
  { value: 'points', label: 'Points', description: 'Physical ice strata scaled by daily points (0–20)' },
  { value: 'ratio', label: 'Ratio to baseline', description: 'Effort relative to personal normal (1.0× = steel ring)' },
  { value: 'flags', label: 'Flags', description: 'Dark dust bands for unruled spikes and implausible days' },
  { value: 'team', label: 'Team', description: 'Four team shelves scored by size-independent mean' },
  { value: 'streak', label: 'Streak', description: 'Consecutive logged days without an air gap' },
];

const ROLES: { value: CoreRole; label: string }[] = [
  { value: 'referee', label: 'Referee' },
  { value: 'participant', label: 'Participant' },
];

export function HomePage() {
  const { store, me } = useApp<Schema>();
  const colors = useThemeColors();
  const palette = useMemo(() => buildIcePalette(colors), [colors]);
  const reduced = useReducedMotion();
  const isDesktop = useIsDesktop();

  const [view, setView] = useState<'stage' | 'list'>('stage');
  const [lens, setLens] = useState<CoreLens>('points');
  const [role, setRole] = useState<CoreRole>(me.isAdmin ? 'referee' : 'participant');
  const [focusSub, setFocusSub] = useState<string | null>(null);
  const [sideOpen, setSideOpen] = useState(true);
  const [webglFailed, setWebglFailed] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const apiRef = useRef<CoreRackApi | null>(null);

  useEffect(() => {
    setRole(me.isAdmin ? 'referee' : 'participant');
  }, [me.isAdmin]);

  const loader = useCallback(() => loadIceCoreSnapshot(store), [store]);
  const state = useAsync(loader, [loader]);
  usePolling(state.reload, 5000);

  const snapshot = state.data ?? null;

  const effectiveRole: CoreRole = me.isAdmin ? role : 'participant';
  const effectiveViewerSub =
    effectiveRole === 'participant' && me.isAdmin ? 'demo-participant' : me.sub;

  const today = useMemo(
    () => (snapshot ? buildTodayItems(snapshot, effectiveRole, effectiveViewerSub) : []),
    [snapshot, effectiveRole, effectiveViewerSub],
  );

  const focusedCore = useMemo(
    () => (snapshot && focusSub ? snapshot.cores.find((c) => c.participant.personSub === focusSub) ?? null : null),
    [snapshot, focusSub],
  );

  const use3D = supportsWebGL() && !webglFailed;

  const clearFocus = useCallback(() => {
    setFocusSub(null);
    apiRef.current?.resetView();
  }, []);

  useHotkeys({
    escape: () => {
      if (shortcutsOpen) setShortcutsOpen(false);
      else clearFocus();
    },
    'shift+?': () => setShortcutsOpen((o) => !o),
  });

  const legendItems = useMemo<LegendItem[]>(() => {
    switch (lens) {
      case 'points':
        return [
          { label: 'Blue-white (above)', color: palette.blueWhiteIce, shape: 'square' },
          { label: 'Clear ice (normal)', color: palette.clearIce, shape: 'square' },
          { label: 'Cloudy (below)', color: palette.cloudyIce, shape: 'square' },
          { label: 'Dust band (flagged)', color: palette.dustBand, shape: 'dot' },
          { label: 'Steel ring (normal)', color: palette.baselineRing, shape: 'ring' },
        ];
      case 'ratio':
        return [
          { label: '≥ 1.25× normal', color: palette.blueWhiteIce, shape: 'square' },
          { label: '0.95–1.24× normal', color: palette.clearIce, shape: 'square' },
          { label: '< 0.95× normal', color: palette.cloudyIce, shape: 'square' },
          { label: 'Flagged band', color: palette.dustBand, shape: 'dot' },
        ];
      case 'flags':
        return [
          { label: 'Unruled dust band', color: palette.dustBand, shape: 'dot' },
          { label: 'Cleared / normal ice', color: palette.cloudyIce, shape: 'square' },
        ];
      case 'team':
        return [
          { label: 'Borealis Lab', color: palette.teamColors['Borealis Lab'], shape: 'dot' },
          { label: 'Glacier Ridge', color: palette.teamColors['Glacier Ridge'], shape: 'dot' },
          { label: 'Drift Station', color: palette.teamColors['Drift Station'], shape: 'dot' },
          { label: 'Firn Watch', color: palette.teamColors['Firn Watch'], shape: 'dot' },
        ];
      case 'streak':
        return [
          { label: 'Active streak (≥ 4d)', color: palette.blueWhiteIce, shape: 'square' },
          { label: 'Building streak (< 4d)', color: palette.cloudyIce, shape: 'square' },
          { label: 'Air gap (missed day)', color: palette.airGap, shape: 'ring' },
        ];
    }
  }, [lens, palette]);

  const handleTodaySelect = (item: CoreTodayItem) => {
    setLens(item.targetLens);
    if (item.focusSub) setFocusSub(item.focusSub);
    if (view === 'list') setView('stage');
  };

  const stageBg = `radial-gradient(ellipse at 40% 18%, ${palette.bgTop} 0%, ${palette.bgBottom} 100%)`;

  const pendingFlags = snapshot ? snapshot.flaggedQueue.filter((f) => f.ruling == null).length : 0;
  const metaText = snapshot
    ? `Day ${snapshot.daysElapsed} of ${snapshot.totalDays} · ${snapshot.cores.length} cores · ${snapshot.teams.length} shelves · ${pendingFlags} pending ${pendingFlags === 1 ? 'flag' : 'flags'}`
    : 'Loading cold room…';

  const stageNode =
    state.loading && !snapshot ? (
      <StageMessage title="Opening the cold room…">Loading ice cores, baseline medians, and referee queue.</StageMessage>
    ) : state.error ? (
      <StageMessage title="Unable to open Core Rack">{state.error.message}</StageMessage>
    ) : snapshot ? (
      <div className="relative h-full w-full">
        {use3D ? (
          <Suspense
            fallback={
              <CoreRackSvg
                snapshot={snapshot}
                lens={lens}
                focusSub={focusSub}
                label="Ice Core rack — stacked daily strata columns"
                onPickCore={setFocusSub}
              />
            }
          >
            <CoreRackCanvas
              snapshot={snapshot}
              lens={lens}
              focusSub={focusSub}
              shiftPx={isDesktop && sideOpen ? 320 : 0}
              reduced={reduced}
              label="Ice Core cold-room rack — 18 cylindrical cores on 4 brushed-steel shelves"
              onPickCore={setFocusSub}
              onError={() => setWebglFailed(true)}
              apiRef={apiRef}
            />
          </Suspense>
        ) : (
          <CoreRackSvg
            snapshot={snapshot}
            lens={lens}
            focusSub={focusSub}
            label="Ice Core rack — stacked daily strata columns"
            onPickCore={setFocusSub}
          />
        )}

        {focusedCore && (
          <div className="pointer-events-none absolute left-4 top-32 z-20 md:left-6">
            <CoreInspector
              core={focusedCore}
              daysElapsed={snapshot.daysElapsed}
              onClose={() => setFocusSub(null)}
            />
          </div>
        )}
      </div>
    ) : null;

  return (
    <>
      <StagePage
        label="The Core Rack"
        view={view}
        title="The Core Rack"
        meta={metaText}
        background={stageBg}
        breadcrumb={[
          { label: 'Core Rack', onClick: clearFocus },
          {
            label: focusedCore
              ? `${focusedCore.participant.personName} (${focusedCore.participant.team})`
              : `${snapshot?.teams.length ?? 4} team shelves`,
          },
        ]}
        topRight={
          <div className="flex items-center gap-1.5">
            {view === 'stage' && use3D && (
              <div className="hidden items-center gap-1 rounded-lg border border-line bg-[var(--glass)] p-0.5 backdrop-blur-md md:flex">
                <IconButton
                  label="Orbit rack"
                  icon={<RotateCw className="h-3.5 w-3.5" />}
                  size="sm"
                  onClick={() => apiRef.current?.rotateBy(Math.PI / 5)}
                />
                <IconButton
                  label="Zoom in"
                  icon={<Plus className="h-3.5 w-3.5" />}
                  size="sm"
                  onClick={() => apiRef.current?.zoom(0.86)}
                />
                <IconButton
                  label="Zoom out"
                  icon={<Minus className="h-3.5 w-3.5" />}
                  size="sm"
                  onClick={() => apiRef.current?.zoom(1.16)}
                />
                <IconButton
                  label="Reset view"
                  icon={<RotateCcw className="h-3.5 w-3.5" />}
                  size="sm"
                  onClick={clearFocus}
                />
              </div>
            )}
            <IconButton
              label="Keyboard shortcuts"
              icon={<HelpCircle className="h-4 w-4" />}
              size="sm"
              onClick={() => setShortcutsOpen(true)}
            />
            <ViewToggle value={view} onChange={setView} stageLabel="Rack" listLabel="List" glass={view === 'stage'} />
          </div>
        }
        lenses={<LensBar lenses={LENSES} value={lens} onChange={setLens} glass />}
        legend={<Legend title={LENSES.find((l) => l.value === lens)?.label ?? 'Key'} items={legendItems} collapsible />}
        bottomRight={
          me.isAdmin ? <ViewAsSwitch options={ROLES} value={role} onChange={setRole} glass /> : undefined
        }
        sideOpen={sideOpen}
        onSideOpenChange={setSideOpen}
        sideCount={today.length}
        side={
          <TodayPanel
            bare
            title="Today"
            items={today}
            activeId={today.find((t) => t.focusSub && t.focusSub === focusSub)?.id ?? null}
            onSelect={(item) => handleTodaySelect(item as CoreTodayItem)}
          />
        }
        stage={stageNode}
        list={
          snapshot ? (
            <CoreRackList
              cores={snapshot.cores}
              onSelectCore={(sub) => {
                setFocusSub(sub);
                setView('stage');
              }}
            />
          ) : null
        }
      />

      <Dialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} title="Keyboard shortcuts">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
          <dt>
            <Kbd>1</Kbd>–<Kbd>5</Kbd>
          </dt>
          <dd className="text-muted">Switch lens</dd>
          <dt>
            <Kbd>V</Kbd>
          </dt>
          <dd className="text-muted">Switch View as (Referee / Participant)</dd>
          <dt>
            <Kbd>L</Kbd>
          </dt>
          <dd className="text-muted">Toggle Rack / List view</dd>
          <dt>
            <Kbd>Esc</Kbd>
          </dt>
          <dd className="text-muted">Clear selected core or close dialog</dd>
          <dt>
            <Kbd>?</Kbd>
          </dt>
          <dd className="text-muted">Show or hide keyboard shortcuts</dd>
        </dl>
      </Dialog>
    </>
  );
}
