import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import { GlobalizationProvider } from '@/shared/globalization';
import { AgentTaskStages } from '@/modules/core/agents/agent-task-stages';
import type { AgentCommandDetail } from '@/modules/core/agents/agent-command-api';

const { getAgentCommand, saveAgentStageReview, submitAgentCommand, http } = vi.hoisted(() => ({
  getAgentCommand: vi.fn(),
  saveAgentStageReview: vi.fn(),
  submitAgentCommand: vi.fn(),
  http: {},
}));

vi.mock('@/app/session', () => ({ useSession: () => ({ http }) }));
vi.mock('@/modules/core/agents/agent-command-api', async importOriginal => ({
  ...await importOriginal<typeof import('@/modules/core/agents/agent-command-api')>(),
  getAgentCommand,
  saveAgentStageReview,
  submitAgentCommand,
}));

const analysis = { runId: '26', resultId: '716192ec-36e7-478b-b60c-a3a2e02dd9b1' };
const architecture = { runId: '27', resultId: '42f491b6-96f3-4044-8cc3-dbbeb8571155' };
const revision = 'a'.repeat(40);
const detail: AgentCommandDetail = {
  run: {
    runId: architecture.runId, state: 'Completed', stateRevision: '3', acceptedAtUtc: '2026-12-20T20:00:00Z',
    commandType: 'CodingCommand', agentDefinitionKey: 'ArchitectAgent', taskId: '26',
    productKeyName: 'DCPCoreX', productVersion: '1.0',
  },
  agentTaskId: '1',
  predecessorRunId: analysis.runId,
  predecessorResultId: analysis.resultId,
  latestAnalysis: analysis,
  latestArchitecture: architecture,
  resultId: architecture.resultId,
  revision,
  answer: 'Reviewed design',
  history: [],
};

function stages(current: AgentCommandDetail, canStartStage = true) {
  return <MemoryRouter><GlobalizationProvider language="en-US">
    <AgentTaskStages current={current} taskId="1" currentActions={null}
      canStartStage={canStartStage} renderDetails={() => null} />
  </GlobalizationProvider></MemoryRouter>;
}

beforeEach(() => {
  vi.resetAllMocks();
  getAgentCommand.mockResolvedValue({
    ...detail, run: { ...detail.run, runId: analysis.runId, agentDefinitionKey: 'AnalystAgent' },
    resultId: analysis.resultId, predecessorRunId: null, predecessorResultId: null,
  });
  submitAgentCommand.mockResolvedValue({ runId: '28' });
});

it('submits only after confirmation and uses the exact reviewed Architecture result', async () => {
  render(stages(detail));
  const user = userEvent.setup();
  await user.click(screen.getByRole('tab', { name: 'Development' }));
  await user.click(screen.getByRole('button', { name: 'Generate' }));

  const confirmation = within(screen.getByRole('dialog', { name: 'Generate' }));
  expect(confirmation.getByText('Reviewed design')).toBeVisible();
  expect(confirmation.getByText(architecture.resultId)).toBeVisible();
  expect(confirmation.getByText(revision)).toBeVisible();
  expect(submitAgentCommand).not.toHaveBeenCalled();

  await user.click(confirmation.getByRole('button', { name: 'Submit Generate' }));
  await waitFor(() => expect(submitAgentCommand).toHaveBeenCalledOnce());
  expect(submitAgentCommand).toHaveBeenCalledWith(http, expect.any(String), {
    type: 'CodingCommand', agent: 'DeveloperAgent', instructions: 'Implement the reviewed Architecture result.',
    context: {
      agentTaskId: '1', productKeyName: 'DCPCoreX', productVersion: '1.0', taskId: '26',
      predecessorRunId: architecture.runId, predecessorResultId: architecture.resultId, revision,
    },
  });
});

it('disables confirmation when new Analysis makes the reviewed Architecture stale', async () => {
  const view = render(stages(detail));
  const user = userEvent.setup();
  await user.click(screen.getByRole('tab', { name: 'Development' }));
  await user.click(screen.getByRole('button', { name: 'Generate' }));
  view.rerender(stages({ ...detail, latestAnalysis: { ...analysis, runId: '29' } }));
  expect(screen.getByRole('button', { name: 'Submit Generate' })).toBeDisabled();
  expect(submitAgentCommand).not.toHaveBeenCalled();
});

it('saves blocking answers before Generate and submits an explicit empty attachment selection', async () => {
  const question = { question: 'Which environment should the code support?', blocking: true };
  const stageReview = { reviewId: '0', questions: [question], answers: [], feedback: null };
  saveAgentStageReview.mockResolvedValue({ ...stageReview, reviewId: '64', answers: ['Development'] });
  render(stages({ ...detail, stageReview, documentVersions: [
    { documentObjectId: '15', versionId: '22', contentDigest: 'a'.repeat(64) },
  ] }));
  const user = userEvent.setup();
  await user.click(screen.getByRole('tab', { name: 'Development' }));
  expect(screen.queryByRole('button', { name: 'Generate' })).not.toBeInTheDocument();
  await user.click(screen.getByRole('tab', { name: 'Architecture' }));
  await user.type(screen.getByRole('textbox', { name: question.question }), 'Development');
  await user.click(screen.getByRole('button', { name: 'Save feedback' }));
  await screen.findByText('Answer saved');
  expect(saveAgentStageReview).toHaveBeenCalledWith(http, {
    runId: architecture.runId, resultId: architecture.resultId, previousReviewId: '0', answers: ['Development'], feedback: '',
  });
  expect(submitAgentCommand).not.toHaveBeenCalled();
  await user.click(screen.getByRole('tab', { name: 'Development' }));
  await user.click(screen.getByRole('button', { name: 'Generate' }));
  const confirmation = within(screen.getByRole('dialog', { name: 'Generate' }));
  expect(confirmation.getByText('Document 15, version 22')).toBeVisible();
  await user.click(confirmation.getByRole('button', { name: 'Remove from selection' }));
  await user.click(confirmation.getByRole('button', { name: 'Submit Generate' }));
  await waitFor(() => expect(submitAgentCommand).toHaveBeenCalledOnce());
  expect(submitAgentCommand.mock.calls[0][2].context.documentVersions).toEqual([]);
});

it('opens a separate Development revision draft using the saved review and prior attachment version', async () => {
  const completedRun = '28';
  const development = {
    ...detail, run: { ...detail.run, runId: completedRun, agentDefinitionKey: 'DeveloperAgent' },
    resultId: 'caa4a070-8d7f-4a23-879b-b21d010c393f', predecessorRunId: architecture.runId,
    predecessorResultId: architecture.resultId, stageReview: { reviewId: '65', questions: [], answers: [], feedback: 'Handle empty results' },
    documentVersions: [{ documentObjectId: '19', versionId: '23', contentDigest: 'b'.repeat(64) }],
  };
  const priorAnalysis = await getAgentCommand();
  getAgentCommand.mockImplementation(async (_http, id) => id === architecture.runId ? detail : priorAnalysis);
  render(stages(development));
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'Request revision' }));
  const confirmation = within(screen.getByRole('dialog', { name: 'Request revision' }));
  expect(confirmation.getByText('Handle empty results')).toBeVisible();
  expect(confirmation.getByText('Document 19, version 23')).toBeVisible();
  expect(submitAgentCommand).not.toHaveBeenCalled();
  await user.click(confirmation.getByRole('button', { name: 'Submit revision' }));
  await waitFor(() => expect(submitAgentCommand).toHaveBeenCalledOnce());
  expect(submitAgentCommand.mock.calls[0][2].context).toMatchObject({
    revisionReviewId: '65', predecessorRunId: architecture.runId, documentVersions: development.documentVersions,
  });
});
