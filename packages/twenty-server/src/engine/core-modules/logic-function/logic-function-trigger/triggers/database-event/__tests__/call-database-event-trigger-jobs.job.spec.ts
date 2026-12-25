import { Logger } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';

import type { ObjectRecordEvent } from 'twenty-shared/database-events';

import { ApplicationRepeatedEventRecorderService } from 'src/engine/core-modules/event-logs/emit/application-repeated-event-recorder.service';
import { CallDatabaseEventTriggerJobsJob } from 'src/engine/core-modules/logic-function/logic-function-trigger/triggers/database-event/call-database-event-trigger-jobs.job';
import { MessageQueue } from 'src/engine/core-modules/message-queue/message-queue.constants';
import { ApplicationJobEnqueueThrottlerService } from 'src/engine/core-modules/message-queue/services/application-job-enqueue-throttler.service';
import { getQueueToken } from 'src/engine/core-modules/message-queue/utils/get-queue-token.util';
import { createEmptyFlatEntityMaps } from 'src/engine/metadata-modules/flat-entity/constant/create-empty-flat-entity-maps.constant';
import { addFlatEntityToFlatEntityMapsOrThrow } from 'src/engine/metadata-modules/flat-entity/utils/add-flat-entity-to-flat-entity-maps-or-throw.util';
import { getFlatObjectMetadataMock } from 'src/engine/metadata-modules/flat-object-metadata/__mocks__/get-flat-object-metadata.mock';
import { RecordEventPermissionsReadService } from 'src/engine/permissions/record-event-permissions-read.service';
import { WorkspaceCacheService } from 'src/engine/workspace-cache/services/workspace-cache.service';
import { DatabaseEventTriggerConditionService } from 'src/engine/workspace-event-emitter/services/database-event-trigger-condition.service';
import type { WorkspaceEventBatch } from 'src/engine/workspace-event-emitter/types/workspace-event-batch.type';

const EVENT = {
  recordId: 'record-1',
  properties: { after: { name: 'Secret name' } },
} as ObjectRecordEvent;

const EVENT_BATCH: WorkspaceEventBatch<ObjectRecordEvent> = {
  name: 'company.created',
  workspaceId: 'workspace-1',
  objectMetadata: getFlatObjectMetadataMock({
    universalIdentifier: 'company-uuid',
  }),
  events: [EVENT],
};

const buildFlatEntityMaps = (flatEntity: Record<string, unknown>) =>
  addFlatEntityToFlatEntityMapsOrThrow({
    flatEntity: flatEntity as never,
    flatEntityMaps: createEmptyFlatEntityMaps(),
  });

describe('CallDatabaseEventTriggerJobsJob', () => {
  let job: CallDatabaseEventTriggerJobsJob;
  const bulkAdd = jest.fn();
  const record = jest.fn();
  const filterMatchingEvents = jest.fn();

  beforeEach(async () => {
    jest.clearAllMocks();
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CallDatabaseEventTriggerJobsJob,
        {
          provide: getQueueToken(MessageQueue.logicFunctionQueue),
          useValue: { bulkAdd },
        },
        {
          provide: WorkspaceCacheService,
          useValue: {
            getOrRecompute: jest.fn().mockResolvedValue({
              flatLogicFunctionMaps: buildFlatEntityMaps({
                id: 'function-1',
                universalIdentifier: 'function-1',
                applicationId: 'application-1',
                workspaceId: 'workspace-1',
                name: 'notify-on-created',
                deletedAt: null,
                databaseEventTriggerSettings: {
                  eventName: 'company.created',
                  condition: "status == 'WON'",
                },
              }),
              flatApplicationMaps: {
                byId: {
                  'application-1': {
                    id: 'application-1',
                    universalIdentifier: 'application-1',
                    applicationRegistrationId: 'registration-1',
                    version: '1.2.3',
                    deletedAt: null,
                  },
                },
              },
            }),
          },
        },
        {
          provide: ApplicationJobEnqueueThrottlerService,
          useValue: { throttleOrThrow: jest.fn() },
        },
        {
          provide: ApplicationRepeatedEventRecorderService,
          useValue: { record },
        },
        {
          provide: RecordEventPermissionsReadService,
          useValue: {
            filterReadableEvents: jest.fn().mockResolvedValue([EVENT]),
          },
        },
        {
          provide: DatabaseEventTriggerConditionService,
          useValue: { filterMatchingEvents },
        },
      ],
    }).compile();

    job = module.get(CallDatabaseEventTriggerJobsJob);
  });

  it('should record a condition error in the app logs without the server message', async () => {
    filterMatchingEvents.mockResolvedValue({
      events: [],
      conditionErrorMessage: '"Secret name" is not a date unit',
      conditionErrorReason: 'The condition failed on the values of a record',
    });

    await job.handle(EVENT_BATCH, { jobId: 'job-1' } as never);

    expect(record).toHaveBeenCalledTimes(1);
    expect(record).toHaveBeenCalledWith({
      entry: expect.objectContaining({
        workspaceId: 'workspace-1',
        applicationId: 'application-1',
        applicationRegistrationId: 'registration-1',
        logicFunctionId: 'function-1',
        logicFunctionName: 'notify-on-created',
        source: 'TRIGGER_CONDITION',
        errorCode: 'TRIGGER_CONDITION_FAILED',
      }),
    });
    expect(JSON.stringify(record.mock.calls)).not.toContain('Secret name');
    expect(bulkAdd).not.toHaveBeenCalled();
  });

  it('should record nothing when the condition only filters the event out', async () => {
    filterMatchingEvents.mockResolvedValue({ events: [] });

    await job.handle(EVENT_BATCH, { jobId: 'job-1' } as never);

    expect(record).not.toHaveBeenCalled();
    expect(bulkAdd).not.toHaveBeenCalled();
  });

  it('should still queue the function when its condition passes', async () => {
    filterMatchingEvents.mockResolvedValue({ events: [EVENT] });

    await job.handle(EVENT_BATCH, { jobId: 'job-1' } as never);

    expect(record).not.toHaveBeenCalled();
    expect(bulkAdd).toHaveBeenCalledTimes(1);
  });
});
