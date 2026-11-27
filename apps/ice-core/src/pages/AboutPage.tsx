import { Callout, PageHeader, Section, Table, TableWrap, Td, Th, Tr } from '@x10/shared/ui';

import { ICE_CONFIG } from '../domain/config';

export function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6">
      <PageHeader
        title="About Ice Core"
        subtitle="Baseline-fair workplace fitness challenge · Day 7.5"
      />

      <Section title="Why Ice Core exists">
        <p className="text-sm leading-relaxed text-fg">
          Traditional step challenges reward whoever already runs marathons, get skewed by a single 71,000-step
          watch-in-the-dryer reading, and discourage people returning from injury during the baseline weeks. Ice Core
          scores every participant against their own personal median baseline, caps extreme days, flags implausible
          readings for a human Referee, and ranks teams by per-member mean so team size never helps or hurts.
        </p>
      </Section>

      <Section title="How to read the Core Rack">
        <p className="text-sm leading-relaxed text-fg">
          Every participant is a translucent cylindrical ice core standing on their team&apos;s brushed-steel shelf. Each
          logged day adds one ice disc whose thickness equals that day&apos;s points (0–20): clear ice at baseline,
          luminous blue-white above baseline, cloudy grey below it, a dark dust band when flagged for review, and a thin
          air gap for a missed day. A steel collar ring marks &quot;your normal&quot; (10 points per elapsed day).
        </p>
      </Section>

      <Section title="Rules & thresholds (config.ts)">
        <TableWrap>
          <Table>
            <thead>
              <Tr>
                <Th>Constant</Th>
                <Th numeric>Value</Th>
                <Th>Purpose</Th>
              </Tr>
            </thead>
            <tbody>
              <Tr>
                <Td className="font-mono text-xs">BASELINE_DAYS / MIN</Td>
                <Td numeric>{ICE_CONFIG.BASELINE_DAYS} / {ICE_CONFIG.BASELINE_MIN_DAYS}</Td>
                <Td className="text-muted">Pre-challenge window and minimum days before provisional 0.8× cohort median</Td>
              </Tr>
              <Tr>
                <Td className="font-mono text-xs">BASELINE_CLAMP</Td>
                <Td numeric>{ICE_CONFIG.BASELINE_CLAMP_MIN.toLocaleString()}–{ICE_CONFIG.BASELINE_CLAMP_MAX.toLocaleString()}</Td>
                <Td className="text-muted">Floor prevents sandbagging; ceiling keeps marathoners reachable</Td>
              </Tr>
              <Tr>
                <Td className="font-mono text-xs">POINTS_AT_BASELINE / CAP</Td>
                <Td numeric>{ICE_CONFIG.POINTS_AT_BASELINE} / {ICE_CONFIG.POINTS_AT_BASELINE * ICE_CONFIG.MAX_POINTS_RATIO}</Td>
                <Td className="text-muted">10 pts at 1.0× baseline, capped at 20 pts (2.0×)</Td>
              </Tr>
              <Tr>
                <Td className="font-mono text-xs">MAX_STEPS / MAX_SPM</Td>
                <Td numeric>{ICE_CONFIG.MAX_DAILY_STEPS.toLocaleString()} / {ICE_CONFIG.MAX_STEPS_PER_ACTIVE_MIN}</Td>
                <Td className="text-muted">Implausible readings score 0 until a Referee clears them</Td>
              </Tr>
              <Tr>
                <Td className="font-mono text-xs">SPIKE_MAD_MULTIPLIER</Td>
                <Td numeric>{ICE_CONFIG.SPIKE_MAD_MULTIPLIER}× MAD</Td>
                <Td className="text-muted">Robust outlier test; unruled spikes cap at 1.5× baseline (15 pts)</Td>
              </Tr>
              <Tr>
                <Td className="font-mono text-xs">EDIT_LOCK_HOURS</Td>
                <Td numeric>{ICE_CONFIG.EDIT_LOCK_HOURS} h</Td>
                <Td className="text-muted">New logs for yesterday/today only; edits lock after 48 hours</Td>
              </Tr>
            </tbody>
          </Table>
        </TableWrap>
      </Section>

      <Callout tone="info" title="Process support notice">
        Ice Core supports fair, inclusive workplace wellness challenges using robust statistical baselines (median and
        MAD). It supports the challenge process and is not medical, health, or compliance advice.
      </Callout>
    </div>
  );
}
