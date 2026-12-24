import { CronTriggerDeduplicationService } from 'src/engine/core-modules/cron/services/cron-trigger-deduplication.service';

const EVERY_DAY_AT_NINE = '0 9 * * *';

describe('CronTriggerDeduplicationService', () => {
  const acquireLock = jest.fn().mockResolvedValue('lock-owner-token');
  const service = new CronTriggerDeduplicationService({
    acquireLock,
  } as never);

  it.each([
    {
      description: 'is due at 9:00 in summer time',
      now: '2026-07-01T07:00:20Z',
      isDue: true,
    },
    {
      description: 'is due at 9:00 in winter time',
      now: '2026-12-01T08:00:20Z',
      isDue: true,
    },
    {
      description: 'is not due at 9:00 UTC',
      now: '2026-07-01T09:00:20Z',
      isDue: false,
    },
  ])(
    'reads the pattern in the given time zone: $description',
    async ({ now, isDue }) => {
      expect(
        await service.shouldDispatch(
          'prefix',
          EVERY_DAY_AT_NINE,
          new Date(now),
          'Europe/Paris',
        ),
      ).toBe(isDue);
    },
  );

  it('does not dispatch for a time zone that does not exist', async () => {
    expect(
      await service.shouldDispatch(
        'prefix',
        EVERY_DAY_AT_NINE,
        new Date('2026-07-01T09:00:20Z'),
        'Not/AZone',
      ),
    ).toBe(false);
  });
});
