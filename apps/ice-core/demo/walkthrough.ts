import type { DemoScript } from '@x10/shared/demo';

export const script: DemoScript = {
  title: 'Ice Core: baseline-fair fitness challenges',
  persona: 'demo-referee',
  scenes: [
    {
      id: 'hook',
      say: [
        'Winter step challenges usually end the same way: the marathon runner wins and everyone else stops logging.',
        'Ice Core turns every participant into a translucent ice core measured strictly against their own personal normal.',
      ],
      async run(h) {
        await h.goto('/', 'demo-referee');
        await h.pause(2400);
      },
    },
    {
      id: 'lenses',
      say: [
        'Each disc is one day of effort, with a steel ring marking ten points per day at baseline.',
        'Switching to the Flags lens isolates dark dust bands where a day tripped our plausibility or spike checks.',
      ],
      async run(h) {
        await h.click(h.page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: 'Flags' }));
        await h.pause(2200);
        await h.click(h.page.getByRole('radiogroup', { name: 'Lens' }).getByRole('radio', { name: 'Team' }));
        await h.pause(1800);
      },
    },
    {
      id: 'today-focus',
      say: [
        'The Today panel ranks what needs attention right now, starting with Gavin Mercer and a seventy-one-thousand-step dryer reading.',
        'Clicking it lifts his core forward into the lab tube inspector so we can read every stratum.',
      ],
      async run(h) {
        await h.click(h.page.getByRole('button', { name: /Gavin Mercer.*implausible/i }));
        await h.pause(2400);
      },
    },
    {
      id: 'view-as',
      say: [
        'The Referee can switch View as to Participant to verify what an everyday teammate sees on their own shelf.',
        'A returning-from-injury teammate gets a provisional baseline at eighty percent of the cohort median.',
      ],
      async run(h) {
        await h.click(h.page.getByRole('radiogroup', { name: 'View as' }).getByRole('radio', { name: 'Participant' }));
        await h.pause(2000);
        await h.click(h.page.getByRole('radiogroup', { name: 'View as' }).getByRole('radio', { name: 'Referee' }));
        await h.pause(1200);
      },
    },
    {
      id: 'referee-desk',
      say: [
        'In the Referee Desk, every flagged day arrives with its steps per active minute and robust five-MAD threshold.',
        'Until cleared, an implausible day scores zero and a robust spike caps at fifteen points.',
        'Clearing or rejecting a day writes an immutable ruling and recalculates the rack immediately.',
      ],
      async run(h) {
        await h.goto('/referee', 'demo-referee');
        await h.pause(1600);
        await h.fill(
          h.page.getByLabel(/Ruling note for Gavin Mercer/i),
          'Watch left in tumble dryer; confirmed by participant',
        );
        await h.click(h.page.getByRole('button', { name: 'Reject' }).first());
        await h.pause(2200);
      },
    },
    {
      id: 'team-rack',
      say: [
        'On the Team Rack, shelves of three to six people compete on equal footing through mean daily points.',
        'Team size cannot help or hurt, and anyone with fewer than three logged days is clearly flagged.',
      ],
      async run(h) {
        await h.goto('/teams', 'demo-referee');
        await h.pause(2200);
      },
    },
    {
      id: 'field-log',
      say: [
        'Participants log yesterday or today in the Field Log with live points and plausibility feedback before saving.',
        'Built on Microsoft Fabric Apps, Ice Core keeps workplace step challenges fair, transparent, and hard to game.',
      ],
      async run(h) {
        await h.goto('/log', 'demo-participant');
        await h.fill(h.page.getByLabel('Steps'), '9400');
        await h.fill(h.page.getByLabel('Active minutes'), '82');
        await h.click(h.page.getByRole('button', { name: 'Log day' }));
        await h.pause(2200);
      },
    },
  ],
};
