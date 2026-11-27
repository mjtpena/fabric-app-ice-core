import { entity, role, text, uuid } from '@microsoft/rayfin-core';

/** Participant enrolled in a challenge and assigned to a team shelf. */
@entity()
@role('authenticated', 'read')
@role('authenticated', ['create', 'update', 'delete'], {
  policy: (claims, item) => claims.sub.eq(item.personSub),
})
export class Participant {
  @uuid() id!: string;
  @uuid() challengeId!: string;
  @text({ min: 1, max: 255 }) personSub!: string;
  @text({ min: 1, max: 100 }) personName!: string;
  @text({ min: 1, max: 40 }) team!: string;
}
