import { useMemo, useState } from 'react';
import {
  Badge,
  Card,
  Field,
  Input,
  PageHeader,
  Section,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { ICE_CONFIG } from '../domain/config';
import {
  computeDailyPoints,
  computePersonalBaseline,
  evaluatePlausibility,
  resolveAwardedPoints,
} from '../domain/rules';

export function BaselineSheetPage() {
  const [baselineInput, setBaselineInput] = useState('7200, 7600, 7800, 8000, 8100, 8400, 7900, 42000');
  const [cohortMedianText, setCohortMedianText] = useState('8000');
  const [todayStepsText, setTodayStepsText] = useState('16000');
  const [activeMinText, setActiveMinText] = useState('110');

  const calc = useMemo(() => {
    const parsedBaseline = baselineInput
      .split(/[\s,]+/)
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n > 0);
    const cohortMed = Math.max(1000, Number(cohortMedianText) || ICE_CONFIG.DEFAULT_COHORT_MEDIAN);
    const baseline = computePersonalBaseline(parsedBaseline, cohortMed);
    const todaySteps = Math.max(0, Number(todayStepsText) || 0);
    const activeMin = activeMinText.trim() === '' ? null : Math.max(0, Number(activeMinText) || 0);
    const plausibility = evaluatePlausibility(
      { value: todaySteps, activeMinutes: activeMin },
      [...parsedBaseline, todaySteps],
    );
    const rawPts = computeDailyPoints(todaySteps, baseline.baseline);
    const awardedPts = resolveAwardedPoints(todaySteps, baseline.baseline, plausibility, null);
    return { parsedBaseline, baseline, todaySteps, activeMin, plausibility, rawPts, awardedPts };
  }, [baselineInput, cohortMedianText, todayStepsText, activeMinText]);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
      <PageHeader
        title="Baseline Sheet"
        subtitle="Worked example of median baselines, clamping, the 20-point cap, and spike checks"
      />

      <Section title="Interactive worked example">
        <Card>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Pre-challenge baseline days (comma-separated steps)" htmlFor="sheet-baseline">
              <Input
                id="sheet-baseline"
                value={baselineInput}
                onChange={(e) => setBaselineInput(e.target.value)}
              />
            </Field>
            <Field label="Cohort median (used if < 7 baseline days)" htmlFor="sheet-cohort">
              <Input
                id="sheet-cohort"
                type="number"
                value={cohortMedianText}
                onChange={(e) => setCohortMedianText(e.target.value)}
              />
            </Field>
            <Field label="Challenge day steps" htmlFor="sheet-steps">
              <Input
                id="sheet-steps"
                type="number"
                value={todayStepsText}
                onChange={(e) => setTodayStepsText(e.target.value)}
              />
            </Field>
            <Field label="Active minutes" htmlFor="sheet-mins">
              <Input
                id="sheet-mins"
                type="number"
                value={activeMinText}
                onChange={(e) => setActiveMinText(e.target.value)}
              />
            </Field>
          </div>

          <div className="mt-5">
            <StatStrip>
              <Stat
                label="Computed baseline"
                value={`${calc.baseline.baseline.toLocaleString()} steps`}
                hint={
                  calc.baseline.provisional
                    ? `Provisional (${calc.parsedBaseline.length} < ${ICE_CONFIG.BASELINE_MIN_DAYS} days)`
                    : `Median of ${calc.parsedBaseline.length} days (clamped ${calc.baseline.clamped})`
                }
              />
              <Stat
                label="Effort ratio"
                value={`${(calc.todaySteps / calc.baseline.baseline).toFixed(2)}×`}
                hint={`Raw points ${calc.rawPts.toFixed(1)} (cap 20)`}
              />
              <Stat
                label="Plausibility check"
                value={calc.plausibility.flag === 'none' ? 'Clear ice' : calc.plausibility.flag}
                hint={calc.plausibility.reason ?? 'Within normal range'}
              />
              <Stat
                label="Awarded points"
                value={`${calc.awardedPts.toFixed(1)} pts`}
                hint={calc.plausibility.flag === 'none' ? 'Immediate' : 'Until referee rules'}
              />
            </StatStrip>
          </div>
        </Card>
      </Section>

      <Section title="Scoring rules & thresholds">
        <TableWrap>
          <Table>
            <thead>
              <Tr>
                <Th>Rule</Th>
                <Th>Threshold</Th>
                <Th>Effect</Th>
              </Tr>
            </thead>
            <tbody>
              <Tr>
                <Td className="font-medium text-fg">Personal baseline</Td>
                <Td className="font-mono text-xs">
                  {ICE_CONFIG.BASELINE_DAYS}d median · [{ICE_CONFIG.BASELINE_CLAMP_MIN.toLocaleString()}, {ICE_CONFIG.BASELINE_CLAMP_MAX.toLocaleString()}]
                </Td>
                <Td className="text-muted">Resists single-day outliers; floor blocks sandbagging; ceiling keeps marathoners reachable.</Td>
              </Tr>
              <Tr>
                <Td className="font-medium text-fg">Provisional baseline</Td>
                <Td className="font-mono text-xs">
                  &lt; {ICE_CONFIG.BASELINE_MIN_DAYS} days → {ICE_CONFIG.PROVISIONAL_COHORT_FACTOR}× cohort median
                </Td>
                <Td className="text-muted">Returning-from-injury participants still compete fairly without 14 baseline days.</Td>
              </Tr>
              <Tr>
                <Td className="font-medium text-fg">Daily points cap</Td>
                <Td className="font-mono text-xs">
                  {ICE_CONFIG.POINTS_AT_BASELINE} × clamp(value / baseline, 0, {ICE_CONFIG.MAX_POINTS_RATIO})
                </Td>
                <Td className="text-muted">10 pts at normal; doubling your normal hits the 20-pt ceiling.</Td>
              </Tr>
              <Tr>
                <Td className="font-medium text-fg">Implausible ceiling</Td>
                <Td className="font-mono text-xs">
                  &gt; {ICE_CONFIG.MAX_DAILY_STEPS.toLocaleString()} steps or &gt; {ICE_CONFIG.MAX_STEPS_PER_ACTIVE_MIN} steps/min
                </Td>
                <Td className="text-muted">
                  <Badge tone="bad">0 pts</Badge> until a Referee clears it.
                </Td>
              </Tr>
              <Tr>
                <Td className="font-medium text-fg">Robust spike test</Td>
                <Td className="font-mono text-xs">
                  value &gt; median + {ICE_CONFIG.SPIKE_MAD_MULTIPLIER}×MAD
                </Td>
                <Td className="text-muted">
                  <Badge tone="warn">Capped at 15 pts</Badge> (1.5× baseline) until a Referee clears it.
                </Td>
              </Tr>
              <Tr>
                <Td className="font-medium text-fg">Logging & edit lock</Td>
                <Td className="font-mono text-xs">Yesterday or today · {ICE_CONFIG.EDIT_LOCK_HOURS}h lock</Td>
                <Td className="text-muted">Prevents retroactive bulk-padding at the end of a challenge.</Td>
              </Tr>
            </tbody>
          </Table>
        </TableWrap>
      </Section>
    </div>
  );
}
