export type CommonAggregatedValues = Record<string, number>;

export type CommonRelationAggregatedValues = {
  valuesByParentRecordId: Partial<Record<string, CommonAggregatedValues>>;
  hasNextPageByParentRecordId: Partial<Record<string, boolean>>;
  relations: CommonRelationsAggregatedValues;
};

export type CommonRelationsAggregatedValues = Partial<
  Record<string, CommonRelationAggregatedValues>
>;
