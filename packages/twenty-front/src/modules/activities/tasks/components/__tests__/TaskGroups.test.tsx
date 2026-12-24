import { act, render, screen } from '@testing-library/react';
import { mockAllIsIntersecting } from 'react-intersection-observer/test-utils';

import { TaskGroups } from '@/activities/tasks/components/TaskGroups';
import { useTasks } from '@/activities/tasks/hooks/useTasks';
import { type Task } from '@/activities/types/Task';

jest.mock('@/activities/tasks/hooks/useTasks', () => ({
  useTasks: jest.fn(),
}));

jest.mock('@/activities/hooks/useCreateActivityForTargetRecord', () => ({
  useCreateActivityForTargetRecord: () => ({
    canCreateActivity: false,
    createActivity: jest.fn(),
  }),
}));

jest.mock('@/object-metadata/hooks/useObjectMetadataItem', () => ({
  useObjectMetadataItem: () => ({ objectMetadataItem: { fields: [] } }),
}));

jest.mock('@/page-layout/widgets/components/WidgetHeaderCountEffect', () => ({
  WidgetHeaderCountEffect: () => null,
}));

jest.mock('@/activities/tasks/components/TaskList', () => ({
  TaskList: ({ title, tasks }: { title: string; tasks: Task[] }) => (
    <div>
      {title}: {tasks.length}
    </div>
  ),
}));

const useTasksMock = jest.mocked(useTasks);

const renderTaskGroups = ({
  hasNextPage,
  tasks = [{ id: '1', status: 'TODO', __typename: 'Task' } as Task],
}: {
  hasNextPage: boolean;
  tasks?: Task[];
}) => {
  const fetchMoreTasks = jest.fn().mockResolvedValue([]);

  useTasksMock.mockReturnValue({
    tasks,
    tasksLoading: false,
    fetchMoreTasks,
    hasNextPage,
    totalCountTasks: tasks.length,
  });

  render(
    <TaskGroups
      targetableObject={{
        id: 'company-1',
        targetObjectNameSingular: 'company',
      }}
    />,
  );

  return { fetchMoreTasks };
};

describe('TaskGroups', () => {
  it('should fetch the next page when the end of the list is visible', async () => {
    const { fetchMoreTasks } = renderTaskGroups({ hasNextPage: true });

    expect(screen.getByText('TODO: 1')).toBeInTheDocument();
    expect(fetchMoreTasks).not.toHaveBeenCalled();

    await act(async () => mockAllIsIntersecting(true));

    expect(fetchMoreTasks).toHaveBeenCalledTimes(1);
  });

  it('should not fetch when there is no next page', async () => {
    const { fetchMoreTasks } = renderTaskGroups({ hasNextPage: false });

    await act(async () => mockAllIsIntersecting(true));

    expect(fetchMoreTasks).not.toHaveBeenCalled();
  });
});
