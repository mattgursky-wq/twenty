import gql from 'graphql-tag';
import { createManyOperationFactory } from 'test/integration/graphql/utils/create-many-operation-factory.util';
import { destroyManyOperationFactory } from 'test/integration/graphql/utils/destroy-many-operation-factory.util';
import { makeGraphqlApiRequest } from 'test/integration/graphql/utils/make-graphql-api-request.util';

const TEST_PET_IDS = {
  CAT: '20202020-eeee-4000-8000-000000000001',
  DOG: '20202020-eeee-4000-8000-000000000002',
  WITHOUT_SPECIES: '20202020-eeee-4000-8000-000000000003',
};

const ALL_TEST_PET_IDS = Object.values(TEST_PET_IDS);

const findPetIds = async (filter: Record<string, unknown>) => {
  const response = await makeGraphqlApiRequest({
    query: gql`
      query Pets($filter: PetFilterInput) {
        pets(filter: $filter, first: 10) {
          edges {
            node {
              id
            }
          }
        }
      }
    `,
    variables: {
      filter: { and: [{ id: { in: ALL_TEST_PET_IDS } }, filter] },
    },
  });

  expect(response.body.errors).toBeUndefined();

  return response.body.data.pets.edges
    .map((edge: { node: { id: string } }) => edge.node.id)
    .sort();
};

describe('Negated filters on empty values (e2e)', () => {
  beforeAll(async () => {
    const response = await makeGraphqlApiRequest(
      createManyOperationFactory({
        objectMetadataSingularName: 'pet',
        objectMetadataPluralName: 'pets',
        gqlFields: 'id species age',
        data: [
          { id: TEST_PET_IDS.CAT, name: 'Cat', species: 'CAT', age: 3 },
          { id: TEST_PET_IDS.DOG, name: 'Dog', species: 'DOG', age: 9 },
          {
            id: TEST_PET_IDS.WITHOUT_SPECIES,
            name: 'Unknown',
            species: null,
            age: null,
          },
        ],
        upsert: true,
      }),
    );

    expect(response.body.errors).toBeUndefined();
  });

  afterAll(async () => {
    await makeGraphqlApiRequest(
      destroyManyOperationFactory({
        objectMetadataSingularName: 'pet',
        objectMetadataPluralName: 'pets',
        gqlFields: 'id',
        filter: { id: { in: ALL_TEST_PET_IDS } },
      }),
    );
  });

  it.each([
    {
      description: 'not in keeps a record without a value',
      filter: { not: { species: { in: ['CAT'] } } },
      expectedIds: [TEST_PET_IDS.DOG, TEST_PET_IDS.WITHOUT_SPECIES],
    },
    {
      description: 'not eq keeps a record without a value',
      filter: { not: { species: { eq: 'CAT' } } },
      expectedIds: [TEST_PET_IDS.DOG, TEST_PET_IDS.WITHOUT_SPECIES],
    },
    {
      description: 'not gt keeps a record without a value',
      filter: { not: { age: { gt: 5 } } },
      expectedIds: [TEST_PET_IDS.CAT, TEST_PET_IDS.WITHOUT_SPECIES],
    },
    {
      description: 'a double negation gives the same records as the condition',
      filter: { not: { not: { species: { in: ['CAT'] } } } },
      expectedIds: [TEST_PET_IDS.CAT],
    },
    {
      description: 'a negated or group keeps a record that matches no part',
      filter: {
        not: { or: [{ species: { eq: 'CAT' } }, { age: { gt: 5 } }] },
      },
      expectedIds: [TEST_PET_IDS.WITHOUT_SPECIES],
    },
    {
      description: 'a negated and group keeps a record that misses one part',
      filter: {
        not: { and: [{ species: { eq: 'CAT' } }, { age: { gt: 1 } }] },
      },
      expectedIds: [TEST_PET_IDS.DOG, TEST_PET_IDS.WITHOUT_SPECIES],
    },
    {
      description: 'not is NULL still returns only records with a value',
      filter: { not: { species: { is: 'NULL' } } },
      expectedIds: [TEST_PET_IDS.CAT, TEST_PET_IDS.DOG],
    },
    {
      description: 'in without a negation leaves out a record without a value',
      filter: { species: { in: ['CAT'] } },
      expectedIds: [TEST_PET_IDS.CAT],
    },
  ])('should apply: $description', async ({ filter, expectedIds }) => {
    expect(await findPetIds(filter)).toEqual([...expectedIds].sort());
  });
});
