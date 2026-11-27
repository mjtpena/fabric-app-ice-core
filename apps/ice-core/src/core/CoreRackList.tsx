import { Badge, Table, TableWrap, Td, Th, Tr } from '@x10/shared/ui';

import type { ParticipantCore } from '../domain/rules';

export interface CoreRackListProps {
  cores: ParticipantCore[];
  onSelectCore(personSub: string): void;
}

export function CoreRackList({ cores, onSelectCore }: CoreRackListProps) {
  const sorted = [...cores].sort(
    (a, b) => b.totalPoints - a.totalPoints || a.participant.personName.localeCompare(b.participant.personName),
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <TableWrap>
        <Table>
          <thead>
            <Tr>
              <Th>Participant</Th>
              <Th>Team shelf</Th>
              <Th numeric>Baseline</Th>
              <Th numeric>Total pts</Th>
              <Th numeric>Pts / day</Th>
              <Th numeric>Streak</Th>
              <Th>Status</Th>
            </Tr>
          </thead>
          <tbody>
            {sorted.map((core) => (
              <Tr
                key={core.participant.id}
                className="cursor-pointer hover:bg-surface-2"
                onClick={() => onSelectCore(core.participant.personSub)}
              >
                <Td className="font-medium text-fg">{core.participant.personName}</Td>
                <Td className="text-muted">{core.participant.team}</Td>
                <Td numeric>
                  {core.baseline.baseline.toLocaleString()}
                  {core.baseline.provisional && (
                    <span className="ml-1.5 text-[11px] text-muted">(prov)</span>
                  )}
                </Td>
                <Td numeric className="font-semibold text-fg">
                  {core.totalPoints.toFixed(1)}
                </Td>
                <Td numeric>{core.dailyAverage.toFixed(1)}</Td>
                <Td numeric>{core.currentStreak}d</Td>
                <Td>
                  <div className="flex flex-wrap gap-1.5">
                    {core.pendingFlagCount > 0 && (
                      <Badge tone="bad">{core.pendingFlagCount} flagged</Badge>
                    )}
                    {core.lowActivity && <Badge tone="warn">Low logs ({core.loggedChallengeDays})</Badge>}
                    {core.isMarathoner && <Badge tone="info">Ceiling 14k</Badge>}
                    {core.pendingFlagCount === 0 && !core.lowActivity && !core.isMarathoner && (
                      <Badge tone="ok">Clear ice</Badge>
                    )}
                  </div>
                </Td>
              </Tr>
            ))}
          </tbody>
        </Table>
      </TableWrap>
    </div>
  );
}
