import { expect, test } from '@playwright/test';
import { expectNoPageOverflow, future, mockApi, responsiveSizes } from '../fixture-api';

const version = 'a'.repeat(64);
const commit = 'c'.repeat(40);
const deployment = {
  definition: { staticWeb: true, serviceProjects: [] },
  profiles: [{ target: { name: 'Internal', environment: 'QA', publishPath: '/srv/releases' },
    components: ['DCPCoreXWeb'], actions: ['PUBLISH'] }],
};

for (const canSave of [true, false]) {
  test('Deployment profiles respect repository Save permission ' + canSave, async ({ page }) => {
    await mockApi(page, { customerId: 0, agentCommands: true, excludedGrants: canSave ? [] : ['WebSaveCodingRepository'] });
    const repository = { id: 9, productKeyName: 'Demo', displayName: 'Demo web', isActive: true,
      isProvisioned: true, testRoots: ['tests'], deploymentVersion: version, deployment: structuredClone(deployment) };
    await page.route('**/api/agent/listcodingrepositories', route => route.fulfill({ json: [repository] }));
    await page.route('**/api/agent/updatecodingrepository?id=9', route => {
      const body = route.request().postDataJSON();
      expect(body.deploymentVersion).toBe(version);
      expect(body.testRoots).toBeUndefined();
      expect(body.deployment.profiles[0].target.publishPath).toBe('/srv/releases');
      repository.deployment = body.deployment;
      return route.fulfill({ json: { success: true } });
    });
    await page.goto('/codingrepositorylist');
    async function edit() {
      await page.getByText('Demo', { exact: true }).click();
      await page.getByRole('button', { name: 'Edit', exact: true }).click();
    }
    await edit();
    const editor = page.getByRole('dialog', { name: 'Coding repository', exact: true });
    const name = editor.getByLabel('Profile name', { exact: true });
    const save = editor.getByRole('button', { name: 'Save', exact: true });
    await expect(name).toHaveValue('Internal');
    if (!canSave) {
      await expect(name).toBeDisabled();
      await expect(save).toHaveCount(0);
      return;
    }
    await name.fill('Pilot');
    await save.click();
    await expect(editor).toHaveCount(0);
    await edit();
    await expect(name).toHaveValue('Pilot');
    await expect(editor.getByLabel('Test directories')).toHaveValue('tests');
  });
}

for (const mode of ['submit', 'stale', 'denied']) {
  test('Approved Testing to Deployment · ' + mode, async ({ page }) => {
    await mockApi(page, { customerId: 0, agentCommands: true,
      excludedGrants: mode === 'denied' ? ['WebSubmitAgentCommand'] : [] });
    const taskId = '9007199254740993';
    const roles = ['AnalystAgent', 'ArchitectAgent', 'DeveloperAgent', 'TesterAgent', 'DeployerAgent'];
    const stages = roles.map((agentDefinitionKey, index) => ({ agentDefinitionKey,
      latestResult: index === 4 ? undefined : { runId: String(index + 11),
        resultId: String(index + 1).repeat(8) + '-1111-4111-8111-111111111111',
        assignmentRevision: index === 2 ? 'b'.repeat(40) : undefined } }));
    const [latestAnalysis, latestArchitecture, latestDevelopment] = stages.map(s => s.latestResult);
    let submitted = 0;
    let currentVersion = version;
    await page.route('**/api/agent/getagentcommand?*', route => {
      const runId = new URL(route.request().url()).searchParams.get('runId')!;
      const index = Number(runId) - 11;
      const previous = stages[index - 1]?.latestResult;
      return route.fulfill({ json: {
        agentTaskId: taskId, taskStages: stages, latestAnalysis, latestArchitecture, latestDevelopment,
        run: { runId, state: 'Completed', stateRevision: '2', commandType: 'CodingCommand', acceptedAtUtc: future,
          agentDefinitionKey: roles[index], productKeyName: 'Demo', productVersion: '1.0', taskId: '11',
          outcomeCode: index === 4 ? 'DeploymentFailed' : 'Completed' },
        resultId: stages[index].latestResult?.resultId, history: [],
        revision: index === 3 ? latestDevelopment?.assignmentRevision : commit,
        predecessorRunId: previous?.runId, predecessorResultId: previous?.resultId,
        predecessorApprovalId: previous && String(index * 10),
        stageReview: index < 4 ? { reviewId: String((index + 1) * 10), approved: true, answers: [], questions: [] } : null,
        answer: index === 3 ? 'header\n'.repeat(8) + 'Approved\nTesting: Passed' : 'Done',
        testedRevision: index === 3 ? commit : null, deploymentVersion: currentVersion,
        deploymentChoices: [{ name: 'Internal', environment: 'QA', components: ['DCPCoreXWeb'], actions: ['PUBLISH'] }],
        deploymentResult: index === 4 ? { target: 'Internal', environment: 'QA', release: 'R1', revision: commit,
          status: 'Failed', actions: ['PUBLISH'], components: ['DCPCoreXWeb'], exitCode: 1, operations: ['PUBLISH/Failed'] } : null,
      } });
    });
    await page.route('**/api/agent/submitagentcommand', route => {
      submitted++;
      const body = route.request().postDataJSON();
      expect(body).toMatchObject({ agentDefinitionKey: 'DeployerAgent', instructions: 'DEPLOY Internal R1',
        taskContext: { agentTaskId: taskId, predecessorRunId: '14', predecessorApprovalId: '40',
          predecessorResultId: stages[3].latestResult?.resultId, revision: commit, deploymentVersion: version } });
      if (mode === 'stale') {
        currentVersion = 'b'.repeat(64);
        return route.fulfill({ status: 409, json: { message: 'Changed' } });
      }
      return route.fulfill({ json: { runId: '15', state: 'Accepted', stateRevision: '1', acceptedAtUtc: future } });
    });
    await page.goto('/agentexecutiondetail?runId=14');
    await page.getByRole('tab', { name: 'Deployment' }).click();
    const deploy = page.getByRole('button', { name: 'Deploy', exact: true });
    if (mode === 'denied') {
      await expect(deploy).toHaveCount(0);
      return;
    }
    await deploy.click();
    const dialog = page.getByRole('dialog', { name: 'Confirm deployment' });
    await expect(dialog).toContainText(commit);
    await dialog.getByLabel('Target profile').selectOption('Internal');
    await dialog.getByLabel('Release', { exact: true }).fill('R1');
    const confirm = dialog.getByRole('button', { name: 'Confirm deployment' });
    for (const size of responsiveSizes) {
      await page.setViewportSize(size);
      await confirm.scrollIntoViewIfNeeded();
      await expectNoPageOverflow(page, size.width);
    }
    expect(submitted).toBe(0);
    await confirm.click();
    if (mode === 'stale') {
      await expect(dialog).toContainText('Close this dialog');
      await expect(confirm).toBeDisabled();
    } else {
      await expect(page.getByRole('heading', { name: /Deployment outcome/ }).or(
        page.getByRole('status').filter({ hasText: 'Deployment outcome' }))).toContainText('Deployment failed');
    }
    expect(submitted).toBe(1);
  });
}
