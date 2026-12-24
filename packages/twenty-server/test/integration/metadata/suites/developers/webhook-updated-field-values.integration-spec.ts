import { gql } from 'graphql-tag';
import { createOneOperation } from 'test/integration/graphql/utils/create-one-operation.util';
import { destroyOneOperation } from 'test/integration/graphql/utils/destroy-one-operation.util';
import { updateOneOperation } from 'test/integration/graphql/utils/update-one-operation.util';
import { upsertFieldPermissions } from 'test/integration/metadata/suites/field-permission/utils/upsert-field-permissions.util';
import { createOneRole } from 'test/integration/metadata/suites/role/utils/create-one-role.util';
import { deleteOneRole } from 'test/integration/metadata/suites/role/utils/delete-one-role.util';
import {
  createWebhook,
  createWebhookReceiver,
  deleteWebhook,
  type WebhookReceiver,
} from 'test/integration/metadata/suites/utils/webhook-test.util';
import { makeAdminPanelApiRequest } from 'test/integration/twenty-config/utils/make-admin-panel-api-request.util';
import { expectEventually } from 'test/integration/utils/expect-eventually.util';
import { findFieldMetadataIdByName } from 'test/integration/utils/find-field-metadata-id-by-name.util';
import { findObjectMetadataIdByName } from 'test/integration/utils/find-object-metadata-id-by-name.util';
import { v4 } from 'uuid';

const WEBHOOK_RECEIVER_PORT = 4323;
const WEBHOOK_TARGET_URL = `http://127.0.0.1:${WEBHOOK_RECEIVER_PORT}/webhook`;

describe('webhook updated field values (integration)', () => {
  const personId = v4();
  const webhookIds: string[] = [];
  let receiver: WebhookReceiver;
  let restrictedRoleId: string;
  let restrictedWebhookId: string;
  let adminWebhookId: string;

  const createPersonUpdatedWebhook = async (
    roleId?: string,
  ): Promise<string> => {
    const response = await createWebhook({
      input: {
        targetUrl: WEBHOOK_TARGET_URL,
        operations: ['person.updated'],
        roleId,
      },
    });

    expect(response.body.errors).toBeUndefined();
    webhookIds.push(response.body.data.createWebhook.id);

    return response.body.data.createWebhook.id;
  };

  beforeAll(async () => {
    jest.useRealTimers();

    await makeAdminPanelApiRequest({
      query: gql`
        mutation CreateDatabaseConfigVariable($key: String!, $value: JSON!) {
          createDatabaseConfigVariable(key: $key, value: $value)
        }
      `,
      variables: { key: 'OUTBOUND_HTTP_ALLOWED_INTERNAL_HOSTS', value: ['*'] },
    });
    receiver = await createWebhookReceiver(WEBHOOK_RECEIVER_PORT);

    const objectMetadataId = await findObjectMetadataIdByName('person');
    const { data } = await createOneRole({
      expectToFail: false,
      input: {
        label: 'Webhook without job titles',
        canReadAllObjectRecords: true,
        canBeAssignedToApiKeys: true,
      },
    });

    restrictedRoleId = data.createOneRole.id;

    await upsertFieldPermissions({
      expectToFail: false,
      input: {
        roleId: restrictedRoleId,
        fieldPermissions: [
          {
            objectMetadataId,
            fieldMetadataId: await findFieldMetadataIdByName({
              objectMetadataId,
              fieldName: 'jobTitle',
            }),
            canReadFieldValue: false,
          },
        ],
      },
    });
    await createOneOperation({
      objectMetadataSingularName: 'person',
      input: { id: personId, jobTitle: 'Old title', avatarUrl: 'Old avatar' },
    });

    adminWebhookId = await createPersonUpdatedWebhook();
    restrictedWebhookId = await createPersonUpdatedWebhook(restrictedRoleId);
  });

  afterAll(async () => {
    for (const id of webhookIds) {
      await deleteWebhook({ id });
    }
    await destroyOneOperation({
      objectMetadataSingularName: 'person',
      recordId: personId,
    });
    await deleteOneRole({
      expectToFail: false,
      input: { idToDelete: restrictedRoleId },
    });
    await receiver.close();
    await makeAdminPanelApiRequest({
      query: gql`
        mutation DeleteDatabaseConfigVariable($key: String!) {
          deleteDatabaseConfigVariable(key: $key)
        }
      `,
      variables: { key: 'OUTBOUND_HTTP_ALLOWED_INTERNAL_HOSTS' },
    });
    jest.useFakeTimers();
  });

  it('should send previous and new values, but only of fields the role of the webhook can read', async () => {
    await updateOneOperation({
      objectMetadataSingularName: 'person',
      recordId: personId,
      input: { jobTitle: 'New title', avatarUrl: 'New avatar' },
    });

    await expectEventually(
      () => {
        expect(receiver.receivedPayloads).toHaveLength(2);
      },
      { timeoutMs: 30_000, intervalMs: 100 },
    );

    expect(receiver.receivedPayloads).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          webhookId: adminWebhookId,
          updatedFields: expect.arrayContaining(['avatarUrl', 'jobTitle']),
          diff: expect.objectContaining({
            avatarUrl: { before: 'Old avatar', after: 'New avatar' },
            jobTitle: { before: 'Old title', after: 'New title' },
          }),
        }),
        expect.objectContaining({
          webhookId: restrictedWebhookId,
          updatedFields: ['avatarUrl'],
          diff: { avatarUrl: { before: 'Old avatar', after: 'New avatar' } },
        }),
      ]),
    );
  }, 60_000);
});
