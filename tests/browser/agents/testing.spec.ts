import { expect, test } from '@playwright/test';
import { future, mockApi, responsiveSizes } from '../fixture-api';

test('Testing pins the approved Developer commit and only offers approval for a pass', async ({ page }) => {
  await mockApi(page, { customerId: 0, agentCommands: true });
  const roles = ['AnalystAgent', 'ArchitectAgent', 'DeveloperAgent', 'TesterAgent'];
  const stages = roles.map((agentDefinitionKey, index) => ({
    agentDefinitionKey, codingStage: ['Analysis', 'Architecture', 'Development', 'Testing'][index], latestResult: {
      runId: String(index + 11), resultId: String(index + 1).repeat(8) + '-1111-4111-8111-111111111111',
      predecessorRunId: index ? String(index + 10) : undefined,
      resultRevision: index === 2 ? 'b'.repeat(40) : undefined,
    },
  }));
  const [latestAnalysis, latestArchitecture, latestDevelopment] = stages.map(stage => stage.latestResult);
  let skipReason = '';
  let verdict = '';
  let structured = false;
  const tester = { runId: '14', agentTaskType: 'CodingTask', state: 'Completed', stateRevision: '4',
    agentDefinitionKey: 'TesterAgent', codingStage: 'Testing', agentTaskId: '5', productKeyName: 'Demo', productVersion: '1.0', acceptedAtUtc: future };
  await page.route('**/api/agent/getagenttaskoverview?*', route => route.fulfill({ json: {
    task: { agentTaskId: '5', productKeyName: 'Demo', productVersion: '1', originalRequest: 'Change' },
    stages, history: [tester, { ...tester, runId: '10' }],
  } }));
  await page.route('**/api/agent/getagentcommand?*', route => {
    const index = Number(new URL(route.request().url()).searchParams.get('runId')) - 11;
    if (index === -1) return route.fulfill({ json: { agentTaskId: '5', run: { ...tester, runId: '10' },
      history: [], answer: 'Earlier report' } });
    const full = new URL(route.request().url()).searchParams.get('includeTestingEvidence') === 'true';
    if (index === 4) return route.fulfill({ json: {
      agentTaskId: '5', latestAnalysis, latestArchitecture, latestDevelopment, taskStages: stages.map(stage => stage.codingStage === 'Testing'
        ? { ...stage, latestRun: { ...tester, runId: '15', state: 'Skipped', agentDefinitionKey: null } } : stage),
      run: { ...tester, runId: '15', state: 'Skipped', agentDefinitionKey: null },
      resultId: '00000000-0000-4000-8000-000000000015', history: [], baseRevision: latestDevelopment.resultRevision,
      predecessorRunId: '13', predecessorResultId: latestDevelopment.resultId, predecessorReviewId: '30',
      stageReview: { reviewId: '31', sourceRunId: '15', approved: true, decision: 'Approved', answers: [], questions: [], feedback: skipReason },
      deploymentVersion: 'd'.repeat(64),
      deploymentChoices: [{ name: 'Web', environment: 'Development', components: ['Web'], actions: ['PUBLISH'] }],
    } });
    const { agentDefinitionKey, latestResult } = stages[index];
    const prior = stages[index - 1]?.latestResult;
    return route.fulfill({ json: {
      agentTaskId: '5', latestAnalysis, latestArchitecture, latestDevelopment,
      canSkipTesting: index === 2 && verdict === 'Blocked' && !skipReason,
      taskStages: verdict ? stages : stages.slice(0, 3), canGenerateTests: true,
      availableTestRevision: structured ? 'c'.repeat(40) : undefined,
      testingResult: structured && index === 3 ? {
        existing: 'Passed', generation: 'Completed', generated: 'Failed', outcome: 'Failed',
        report: 'Structured evidence', revision: 'c'.repeat(40), testCount: 500, failedCount: 1,
        findings: full ? ['Failed assertion'] : [], files: full ? [{ path: 'Test/test.cs', changeType: 'Added' }] : [],
        tests: full ? Array.from({ length: 500 }, (_, i) => ({
          group: i ? 'Agent Management' : 'Security', suite: i ? 'Testing' : 'Login', name: 'Scenario ' + i,
          origin: i === 499 ? 'Generated' : i ? 'Existing' : 'Modified', status: i === 499 ? 'Failed' : 'Passed',
          message: 'Evidence ' + i, durationMs: i,
        })) : [],
      } : undefined,
      run: { runId: latestResult.runId, agentTaskType: 'CodingTask', state: 'Completed', stateRevision: '4',
        agentDefinitionKey, codingStage: stages[index].codingStage, agentTaskId: '5', productKeyName: 'Demo', productVersion: '1.0', acceptedAtUtc: future },
      resultId: latestResult.resultId, history: [], baseRevision: index === 3 ? latestDevelopment.resultRevision : 'a'.repeat(40),
      answer: index === 3 ? 'header\n'.repeat(8) + 'Checked the change.\nTesting: ' + verdict : 'Approved output',
      predecessorRunId: prior?.runId, predecessorResultId: prior?.resultId,
      predecessorReviewId: prior && String(index * 10),
      stageReview: { reviewId: index === 3 ? '0' : String((index + 1) * 10), questions: [], answers: [], approved: index !== 3 },
    } });
  });
  await page.route('**/api/agent/submitagentcommand', route => {
    verdict = 'Failed';
    return route.fulfill({ json: { runId: '14', agentTaskType: 'CodingTask', codingStage: 'Testing', state: 'Accepted', stateRevision: '1', acceptedAtUtc: future } });
  });
  await page.goto('/agentexecutiondetail?runId=13');
  await page.getByRole('tab', { name: 'Testing' }).click();
  for (const size of responsiveSizes) {
    await page.setViewportSize(size);
    const start = page.getByRole('button', { name: 'Start Testing' });
    await expect(start).toBeEnabled();
    await start.scrollIntoViewIfNeeded();
    await expect(start).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(size.width);
  }
  const request = page.waitForRequest('**/api/agent/submitagentcommand');
  await page.getByRole('button', { name: 'Start Testing' }).click();
  const setup = page.getByRole('dialog');
  const submit = setup.getByRole('button', { name: 'Start Testing' });
  for (const size of responsiveSizes) {
    await page.setViewportSize(size);
    await submit.scrollIntoViewIfNeeded();
    await expect(submit).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(size.width);
  }
  const existing = setup.getByLabel('Execute existing tests');
  const generated = setup.getByLabel('Execute generated tests');
  await existing.uncheck();
  await expect(submit).toBeDisabled();
  await expect(generated).toBeDisabled();
  await setup.getByLabel('Generate tests for changes').check();
  await expect(generated).toBeChecked();
  await generated.uncheck();
  await expect(submit).toBeEnabled();
  await existing.check();
  await generated.check();
  await submit.click();
  expect((await request).postDataJSON()).toMatchObject({ agentDefinitionKey: 'TesterAgent', taskContext: {
    agentTaskId: '5', predecessorRunId: '13', predecessorResultId: latestDevelopment.resultId,
    predecessorReviewId: '30', baseRevision: latestDevelopment.resultRevision,
    testingOptions: { executeExistingTests: true, scope: 'Relevant', generateTests: true, executeGeneratedTests: true },
  } });
  const approve = page.getByRole('button', { name: 'Approve Result' });
  await expect(page.getByText('Testing failed', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start Testing' })).toBeEnabled();
  await expect(approve).toHaveCount(0);
  await page.getByRole('button', { name: 'Return to Development' }).click();
  await expect(page.getByRole('tab', { name: 'Development' })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: 'Use Testing findings' }).click();
  await expect(page.getByRole('textbox', { name: 'Feedback' })).toHaveValue(/Checked the change/);
  verdict = 'Blocked';
  await page.reload();
  await expect(page.getByText(/Testing blocked or missing/)).toBeVisible();
  await expect(approve).toHaveCount(0);
  await page.route('**/api/agent/saveagentstagereview', route => {
    const body = route.request().postDataJSON();
    expect(body).toMatchObject({ runId: '13', previousReviewId: '30', latestTestingRunId: '14', skipTesting: true, decision: 'Approved', feedback: 'Label only' });
    skipReason = body.feedback;
    return route.fulfill({ json: { reviewId: '31', questions: [], answers: [], approved: true, decision: 'Approved', sourceRunId: '15', feedback: skipReason } });
  });
  await page.getByRole('button', { name: 'Skip Testing' }).click();
  const confirm = page.getByRole('button', { name: 'Confirm skip' });
  await expect(confirm).toBeDisabled();
  await page.getByLabel('Reason for skipping Testing').fill('Label only');
  await confirm.click();
  await expect(page.getByText('Testing skipped')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start Testing' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Skip Testing' })).toHaveCount(0);
  await page.getByRole('tab', { name: 'Deployment' }).click();
  await page.getByRole('button', { name: 'Prepare plan' }).click();
  await expect(page.getByRole('dialog')).toContainText('Label only');
  await expect(page.getByRole('dialog')).toContainText(latestDevelopment.resultRevision!);
  skipReason = '';
  verdict = 'Passed';
  await page.goto('/agentexecutiondetail?runId=14');
  await expect(approve).toBeEnabled();

  structured = true;
  await page.reload();
  await expect(approve).toHaveCount(0);
  await page.getByRole('button', { name: 'Start Testing' }).click();
  await existing.uncheck();
  await generated.check();
  await expect(submit).toBeEnabled();
  await setup.getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('button', { name: 'Explore Results' }).click();
  const explorer = page.getByRole('dialog');
  const tab = (name: string) => explorer.getByRole('button', { name, exact: true });
  await tab('Test results').click();
  for (const size of responsiveSizes) {
    await page.setViewportSize(size);
    const first = explorer.getByText('Scenario 499', { exact: true });
    await first.scrollIntoViewIfNeeded();
    await expect(first).toBeInViewport();
    const grid = explorer.getByRole('region', { name: 'Test results' });
    expect(await grid.evaluate(element => {
      element.scrollLeft = element.scrollWidth;
      const local = element.scrollWidth <= element.clientWidth || element.scrollLeft > 0;
      element.scrollLeft = 0;
      return local;
    })).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(size.width);
  }
  await explorer.getByText('Scenario 499', { exact: true }).click();
  await expect(explorer.getByText('Agent Management / Testing / Scenario 499')).toBeVisible();
  await expect(explorer.getByText('Evidence 499')).toBeVisible();
  await explorer.getByRole('combobox', { name: 'Origin' }).selectOption('Modified');
  await expect(explorer.getByText('Scenario 499', { exact: true })).toHaveCount(0);
  await expect(explorer.getByText('Scenario 0', { exact: true })).toBeVisible();
  await explorer.getByRole('combobox', { name: 'Origin' }).selectOption('');
  await explorer.getByLabel('Failed only').check();
  await expect(explorer.getByText('Scenario 0', { exact: true })).toHaveCount(0);
  await explorer.getByLabel('Failed only').uncheck();
  await explorer.getByText('Security', { exact: true }).click();
  await tab('Login (1)').click();
  await expect(explorer.getByText('Scenario 0', { exact: true })).toBeVisible();
  await expect(explorer.getByText('Scenario 499', { exact: true })).toHaveCount(0);
  await tab('Generated files').click();
  await expect(explorer.getByText('Test/test.cs')).toBeVisible();
  await tab('Activity').click();
  await tab('Report').click();
  await expect(explorer.getByText('Structured evidence')).toBeVisible();
  await tab('Findings').click();
  await expect(explorer.getByText('Failed assertion')).toBeVisible();
  await explorer.getByLabel('Testing runs').selectOption('10');
  await tab('Report').click();
  await expect(explorer.getByText('Earlier report')).toBeVisible();
  // Simulate the approved review returned after the operator accepts the passing report.
  await page.route('**/api/agent/getcodingassignmentchanges?*', route => route.fulfill({ json: {
    assignmentBranch: 'agent-task/5', versionBranch: 'version/1.0', resultRevision: 'c'.repeat(40),
    versionRevision: 'a'.repeat(40), status: 'Ready', decision: null, canMerge: true, canReject: true,
    canPush: false, files: [{ path: 'quality/scenario.ts', changeType: 'Added' }],
  } }));
  await page.goto('/agentexecutiondetail?runId=13');
  await expect(page.getByText('Commit including tests')).toBeVisible();
  await expect(page.getByText('quality/scenario.ts')).toBeVisible();
  await page.getByRole('button', { name: 'Approve and merge' }).click();
  const dialog = page.getByRole('alertdialog');
  await expect(dialog).toContainText('Advance agent-task/5 to cccccccccccc');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
});
