import { date, entity, int, role, set, text, uuid } from '@microsoft/rayfin-core';

export type ChallengeKind = 'steps' | 'active-minutes';

/** Fitness challenge configuration owned by the referee/organiser. */
@entity()
@role('authenticated', 'read')
@role('authenticated', ['create', 'update', 'delete'], {
  policy: (claims, item) => claims.sub.eq(item.organiserSub),
})
export class Challenge {
  @uuid() id!: string;
  @text({ min: 3, max: 60 }) name!: string;
  @set('steps', 'active-minutes') kind!: ChallengeKind;
  @date() startsOn!: Date;
  @date() endsOn!: Date;
  @int() baselineDays!: number;
  @text({ min: 1, max: 255 }) organiserSub!: string;
}
