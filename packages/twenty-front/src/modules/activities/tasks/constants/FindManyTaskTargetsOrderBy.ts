import { type RecordGqlOperationOrderBy } from 'twenty-shared/types';

export const FIND_MANY_TASK_TARGETS_ORDER_BY: RecordGqlOperationOrderBy = [
  { task: { status: 'AscNullsLast' } },
  { task: { dueAt: 'AscNullsLast' } },
];
