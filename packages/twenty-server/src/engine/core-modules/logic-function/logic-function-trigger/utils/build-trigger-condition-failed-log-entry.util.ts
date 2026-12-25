import { isDefined } from 'twenty-shared/utils';

import { type FlatApplication } from 'src/engine/core-modules/application/types/flat-application.type';
import { type ApplicationLogEntry } from 'src/engine/core-modules/event-logs/producers/application-log/application-log-entry.interface';
import { buildApplicationPlatformLogEntry } from 'src/engine/core-modules/event-logs/producers/application-log/build-application-platform-log-entry';

export const buildTriggerConditionFailedLogEntry = ({
  workspaceId,
  application,
  logicFunctionId,
  logicFunctionName,
  errorReason,
}: {
  workspaceId: string;
  application: Pick<
    FlatApplication,
    'id' | 'applicationRegistrationId' | 'version'
  >;
  logicFunctionId: string;
  logicFunctionName?: string;
  errorReason?: string;
}): ApplicationLogEntry =>
  buildApplicationPlatformLogEntry({
    workspaceId,
    applicationId: application.id,
    applicationRegistrationId: application.applicationRegistrationId ?? '',
    applicationVersion: application.version ?? '',
    source: 'TRIGGER_CONDITION',
    logicFunctionId,
    logicFunctionName,
    level: 'WARN',
    message: `Trigger condition failed to evaluate${isDefined(errorReason) ? ` (${errorReason})` : ''}. Logic function triggers were skipped.`,
    errorCode: 'TRIGGER_CONDITION_FAILED',
  });
