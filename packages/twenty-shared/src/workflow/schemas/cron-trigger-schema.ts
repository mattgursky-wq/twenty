import { z } from 'zod';
import { baseTriggerSchema } from './base-trigger-schema';

const cronTimeZoneSchema = z
  .string()
  .optional()
  .describe(
    'IANA time zone the hours, minutes and pattern are read in, such as Europe/Paris. They are in UTC when it is not set.',
  );

export const workflowCronTriggerSchema = baseTriggerSchema.extend({
  type: z.literal('CRON'),
  settings: z
    .discriminatedUnion('type', [
      z.strictObject({
        type: z.literal('DAYS'),
        schedule: z.strictObject({
          day: z.number().min(1),
          hour: z.number().min(0).max(23),
          minute: z.number().min(0).max(59),
        }),
        timeZone: cronTimeZoneSchema,
        outputSchema: z.looseObject({}),
      }),
      z.strictObject({
        type: z.literal('HOURS'),
        schedule: z.strictObject({
          hour: z.number().min(1),
          minute: z.number().min(0).max(59),
        }),
        timeZone: cronTimeZoneSchema,
        outputSchema: z.looseObject({}),
      }),
      z.strictObject({
        type: z.literal('MINUTES'),
        schedule: z.strictObject({ minute: z.number().min(1).max(60) }),
        outputSchema: z.looseObject({}),
      }),
      z.strictObject({
        type: z.literal('CUSTOM'),
        pattern: z.string(),
        timeZone: cronTimeZoneSchema,
        outputSchema: z.looseObject({}),
      }),
    ])
    .describe(
      'When the workflow runs. Hours, minutes and cron patterns are in UTC unless timeZone is set: set it to the time zone of the user when they mean a time of day.',
    ),
});
