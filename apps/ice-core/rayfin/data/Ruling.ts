import { date, entity, role, set, text, uuid } from '@microsoft/rayfin-core';

export type RulingOutcome = 'cleared' | 'rejected';

/** Immutable referee ruling on a flagged DayLog. */
@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', {
  policy: (claims, item) => claims.sub.eq(item.organiserSub),
})
export class Ruling {
  @uuid() id!: string;
  @uuid() dayLogId!: string;
  @uuid() challengeId!: string;
  @text({ min: 1, max: 255 }) organiserSub!: string;
  @set('cleared', 'rejected') outcome!: RulingOutcome;
  @text({ max: 200, optional: true }) note?: string;
  @date() at!: Date;
}
