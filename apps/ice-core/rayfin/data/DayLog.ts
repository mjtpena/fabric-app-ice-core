import { date, decimal, entity, int, role, set, text, uuid } from '@microsoft/rayfin-core';

export type LogSource = 'device' | 'manual';

/** Daily activity reading (baseline window or active challenge window). */
@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', {
  policy: (claims, item) => claims.sub.eq(item.participantSub),
})
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.participantSub),
  exclude: ['participantSub', 'challengeId', 'day'],
})
@role('authenticated', 'delete', {
  policy: (claims, item) => claims.sub.eq(item.participantSub),
})
export class DayLog {
  @uuid() id!: string;
  @uuid() challengeId!: string;
  @text({ min: 1, max: 255 }) participantSub!: string;
  @date() day!: Date;
  @decimal() value!: number;
  @int({ optional: true }) activeMinutes?: number;
  @set('device', 'manual') source!: LogSource;
}
