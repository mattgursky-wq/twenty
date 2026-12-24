import type { ObjectRecordEvent } from 'twenty-shared/database-events';

import { transformEventToWebhookEvent } from 'src/engine/metadata-modules/webhook/utils/transform-event-to-webhook-event';

describe('transformEventToWebhookEvent', () => {
  it('should transform event to webhook event', () => {
    const record = {
      recordId: 'recordId',
      properties: {
        after: {
          id: 'id',
          nameSingular: 'nameSingular',
          secret: 'secret',
        },
        updatedFields: ['nameSingular'],
      },
    } as ObjectRecordEvent;

    const expectedResult = {
      record: {
        id: 'id',
        nameSingular: 'nameSingular',
        secret: 'secret',
      },
      updatedFields: ['nameSingular'],
    };

    expect(
      transformEventToWebhookEvent({
        eventName: 'nameSingular.created',
        event: record,
      }),
    ).toEqual(expectedResult);
  });

  it('should pass on the previous and new value of each updated field', () => {
    const event = {
      recordId: 'recordId',
      properties: {
        before: { id: 'id', stage: 'PROPOSAL', name: 'Name' },
        after: { id: 'id', stage: 'CUSTOMER', name: 'Name' },
        updatedFields: ['stage'],
        diff: { stage: { before: 'PROPOSAL', after: 'CUSTOMER' } },
      },
    } as ObjectRecordEvent;

    expect(
      transformEventToWebhookEvent({
        eventName: 'opportunity.updated',
        event,
      }),
    ).toEqual({
      record: { id: 'id', stage: 'CUSTOMER', name: 'Name' },
      updatedFields: ['stage'],
      diff: { stage: { before: 'PROPOSAL', after: 'CUSTOMER' } },
    });
  });

  it('should leave the secret of a webhook record out of the diff', () => {
    const event = {
      recordId: 'recordId',
      properties: {
        before: { id: 'id', targetUrl: 'old', secret: 'old-secret' },
        after: { id: 'id', targetUrl: 'new', secret: 'new-secret' },
        updatedFields: ['targetUrl', 'secret'],
        diff: {
          targetUrl: { before: 'old', after: 'new' },
          secret: { before: 'old-secret', after: 'new-secret' },
        },
      },
    } as ObjectRecordEvent;

    expect(
      transformEventToWebhookEvent({ eventName: 'webhook.updated', event }),
    ).toEqual({
      record: { id: 'id', targetUrl: 'new' },
      updatedFields: ['targetUrl', 'secret'],
      diff: { targetUrl: { before: 'old', after: 'new' } },
    });
  });
});
