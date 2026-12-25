import { buildTriggerConditionFailedLogEntry } from 'src/engine/core-modules/logic-function/logic-function-trigger/utils/build-trigger-condition-failed-log-entry.util';

const BASE_ARGS = {
  workspaceId: 'workspace-1',
  application: {
    id: 'application-1',
    applicationRegistrationId: 'registration-1',
    version: '1.2.3',
  },
  logicFunctionId: 'function-1',
  logicFunctionName: 'notify-on-won',
};

describe('buildTriggerConditionFailedLogEntry', () => {
  it('records the function that was skipped and why', () => {
    expect(
      buildTriggerConditionFailedLogEntry({
        ...BASE_ARGS,
        errorReason: 'Unknown field "status"',
      }),
    ).toMatchObject({
      workspaceId: 'workspace-1',
      applicationId: 'application-1',
      applicationRegistrationId: 'registration-1',
      applicationVersion: '1.2.3',
      logicFunctionId: 'function-1',
      logicFunctionName: 'notify-on-won',
      source: 'TRIGGER_CONDITION',
      level: 'WARN',
      message:
        'Trigger condition failed to evaluate (Unknown field "status"). Logic function triggers were skipped.',
      errorCode: 'TRIGGER_CONDITION_FAILED',
    });
  });

  it('leaves the reason out when there is none to share', () => {
    expect(buildTriggerConditionFailedLogEntry(BASE_ARGS).message).toBe(
      'Trigger condition failed to evaluate. Logic function triggers were skipped.',
    );
  });
});
