import { webcrypto } from 'node:crypto';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AgentTaskEntry } from '@/modules/core/agents/agent-task-entry';
import { GlobalizationProvider } from '@/shared/globalization';
import { DialogManager } from '@/shared/ui/dialog-manager';

const { http, getAgentTask, getAgentCommand, submitAgentCommand } = vi.hoisted(() => ({
  http: { json: vi.fn(), file: vi.fn() },
  getAgentTask: vi.fn(),
  getAgentCommand: vi.fn(),
  submitAgentCommand: vi.fn(),
}));

vi.mock('@/app/session', () => ({ useSession: () => ({ http }) }));
vi.mock('@/app/workspace', () => ({ useWorkspace: () => ({ preferences: undefined }) }));
vi.mock('@/modules/core/agents/agent-command-api', async importOriginal => ({
  ...await importOriginal<typeof import('@/modules/core/agents/agent-command-api')>(),
  getAgentTask,
  getAgentCommand,
  submitAgentCommand,
}));

const taskId = '9007199254740993';
const documentId = '9007199254740995';
const first = '9007199254740997';
const latest = '9007199254740999';
const content = new Uint8Array([116, 101, 120, 116]);
const digest = '982d9e3eb996f559e633f4d194def3761d909f5a3b647d1a851fead67c32c9d1';

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal('crypto', webcrypto);
  getAgentTask.mockResolvedValue({ agentTaskId: taskId, productKeyName: 'DCPCoreX', productVersion: '1.0', originalRequest: 'Review the specification' });
  submitAgentCommand.mockResolvedValue({ runId: '6' });
  http.file.mockResolvedValue({ blob: { size: content.length, arrayBuffer: async () => content.buffer }, name: 'scope.txt' });
  http.json.mockImplementation(async (path: string) => path.includes('uploadobjectdocuments') ? {
    success: true, data: { documentObjectId: documentId, versionId: latest, contentDigest: digest },
  } : [{
    documentId, documentName: 'scope.txt', isDeleted: false, latestVersionId: latest,
    versions: [{ versionId: latest, versionName: 'Second' }, { versionId: first, versionName: 'First' }],
  }]);
});

afterEach(() => vi.unstubAllGlobals());

it.each(['Analysis', 'Architecture'] as const)('pins a selected version only on explicit %s submission', async stage => {
  const planning = stage === 'Architecture';
  const resultId = '42f491b6-96f3-4044-8cc3-dbbeb8571155';
  getAgentCommand.mockResolvedValue({
    agentTaskId: taskId, resultId, run: { runId: '5', state: 'Completed', agentDefinitionKey: 'AnalystAgent', taskId: '5' },
    documentVersions: [{ documentObjectId: documentId, versionId: latest, contentDigest: digest }],
  });
  render(<GlobalizationProvider language="en-US"><DialogManager>
    <AgentTaskEntry taskId={taskId} analysisRunId={planning ? '5' : null} analysisResultId={planning ? resultId : null}
      updatePlan={false} updateAnalysis={false}
      canSubmit onSaved={() => {}} onStarted={() => {}} onClose={() => {}} />
  </DialogManager></GlobalizationProvider>);
  const user = userEvent.setup();
  if (planning) await screen.findByText(`Document ${documentId}, version ${latest}`);
  await user.click(await screen.findByRole('button', { name: 'Documents' }));
  const dialog = within(screen.getByRole('dialog', { name: 'Documents' }));
  await dialog.findByText('scope.txt');
  expect(http.json.mock.calls[0][0]).toBe('/api/document/getobjectdocuments?objectType=AgentTask&objectId=' + taskId);

  await user.selectOptions(dialog.getByRole('combobox', { name: 'Version scope.txt' }), first);
  await user.click(dialog.getByRole('button', { name: 'Select input' }));
  await waitFor(() => expect(dialog.getByRole('button', { name: 'Remove from selection' })).toBeInTheDocument());
  expect(http.file.mock.calls[0][0]).toBe('/api/document/downloadobjectdocument?objectType=AgentTask&objectId=' + taskId +
    '&documentObjectId=' + documentId + '&versionId=' + first);

  fireEvent.change(dialog.getByLabelText('Upload new version scope.txt'), {
    target: { files: [new File(['changed'], 'scope.txt', { type: 'text/plain' })] },
  });
  await waitFor(() => expect(http.json.mock.calls.some(([path]) => path ===
    '/api/document/uploadobjectdocuments?objectType=AgentTask&objectId=' + taskId + '&documentObjectId=' + documentId)).toBe(true));
  await waitFor(() => expect(dialog.getByRole('button', { name: 'Remove from selection' })).toBeEnabled());
  expect(submitAgentCommand).not.toHaveBeenCalled();

  await user.click(dialog.getByRole('button', { name: 'Close' }));
  await user.click(screen.getByRole('button', { name: planning ? 'Design Solution' : 'Do Analysis' }));
  await waitFor(() => expect(submitAgentCommand).toHaveBeenCalledOnce());
  expect(submitAgentCommand.mock.calls[0][2].context.documentVersions).toEqual([
    { documentObjectId: documentId, versionId: first, contentDigest: digest },
  ]);
});
