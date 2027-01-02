import { useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSession } from '@/app/session';
import { useGlobalization } from '@/shared/globalization';
import { ApiFailure, withQuery } from '@/shared/http';
import { DefinitionList, PageGroup, StatusPanel } from '@/shared/ui/page';
import { Button, CheckField, Modal, TextAreaField } from '@/shared/ui/primitives';
import { toast } from '@/shared/ui/toasts';
import { activeAgentStates, createRunHistoryLoader, saveAgentCodingStageReview, submitAgentCommand, type AgentCommandDetail, type AgentCodingStageReviewView, type TestingOptions } from './agent-command-api';
import { agentCommand, agentRole, agentState, agentReason, codingProgressEvent, stages } from './agent-constants';

import { DeploymentResult, RunStatus } from './deployment-result';
import { DeployDialog } from './deploy-dialog';
import { StartTesting } from './start-testing';
import { TestingResultExplorer, TestingSummary } from './testing-result-explorer';
import { CodexActivity } from './codex-activity';
import { AgentStageAttachments } from './agent-stage-attachments';
import { AgentStageReview, hasUnansweredQuestions } from './agent-stage-review';
import { useAgentDetailResource } from './use-agent-detail-resource';

const stageFailures = new Set([
  'CodingWorkspaceFailed', 'CodingProviderStartFailed', 'CodingProviderTurnFailed', 'CodingPrerequisiteFailed', 'CodingToolFailed',
  'CodingRedundantLookup',
]);

export function prerequisiteLabel(reason: string | null | undefined, t: ReturnType<typeof useGlobalization>['t']) {
  const match = /^(Missing|AccessDenied|Unavailable):([^:]+)$/.exec(reason ?? '');
  return match ? t('Agent.Task.Prerequisite' + match[1], { resource: match[2] }) : undefined;
}

export function agentStageIndex(codingStage: string | null | undefined) {
  return stages.findIndex(stage => stage.key === (codingStage === 'DeploymentPlanning' ? 'Deployment' : codingStage));
}

export function AgentTaskStages({ current, taskId, canSubmit, recovering, currentActions, refresh, renderDetails }: {
  current: AgentCommandDetail;
  taskId: string;
  canSubmit: boolean;
  recovering: boolean;
  currentActions: ReactNode;
  refresh: () => void;
  renderDetails: (detail: AgentCommandDetail) => ReactNode;
}) {
  const { http } = useSession();
  const { t, number, error: errorMessage } = useGlobalization();
  const navigate = useNavigate();
  const id = useId();
  const currentStage = agentStageIndex(current.run.codingStage);
  const [selected, setSelected] = useState(currentStage);
  const [retryRunId, setRetryRunId] = useState<string>();
  const [testingDraft, setTestingDraft] = useState<string>();
  const [explorer, setExplorer] = useState<string>();
  const [approvalSlot, setApprovalSlot] = useState<HTMLSpanElement | null>(null);
  const [blockedRuns, setBlockedRuns] = useState<Record<string, boolean>>({});
  const onBlocked = useCallback((runId: string, blocked: boolean) => {
    setBlockedRuns(previous => !!previous[runId] === blocked ? previous : { ...previous, [runId]: blocked });
  }, []);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [revertPreviousChanges, setRevertPreviousChanges] = useState(false);
  const [generateDraft, setGenerateDraft] = useState<AgentCommandDetail>();
  const [generateReviewId, setGenerateReviewId] = useState<string>();
  const [savedReviews, setSavedReviews] = useState<Record<string, AgentCodingStageReviewView>>({});
  const [skipDraft, setSkipDraft] = useState<{ scope: string; reason: string }>();
  const [submitting, setSubmitting] = useState(false);
  const [generationFailure, setGenerationFailure] = useState<unknown>();
  const submission = useRef<{ identity: string; key: string } | undefined>(undefined);
  const sending = useRef(false);
  // A refreshed task can have new approvals even when the predecessor IDs are unchanged.
  const load = useCallback(async (signal: AbortSignal) => {
    const earlier: AgentCommandDetail[] = [];
    let runId = current.predecessorRunId;
    let resultId = current.predecessorResultId;
    for (let index = currentStage - 1; index >= 0; index--) {
      if (!runId && !resultId && index < 3) break;
      if (!runId || !resultId) return { results: earlier, invalidAt: index };
      const source = await createRunHistoryLoader(http, runId)(signal);
      if (source.agentTaskId !== taskId || source.run.runId !== runId ||
        (source.run.state !== agentState.completed && !(index === 3 && source.run.state === agentState.skipped)) || source.resultId !== resultId ||
        source.run.codingStage !== stages[index].key) {
        return { results: earlier, invalidAt: index };
      }
      earlier[index] = source;
      runId = source.predecessorRunId;
      resultId = source.predecessorResultId;
    }
    return { results: earlier, invalidAt: null };
  }, [current, currentStage, http, taskId]);
  const { predecessorRunId, predecessorResultId } = current;
  const scope = useMemo(() => ({ http, taskId, currentStage, predecessorRunId, predecessorResultId }),
    [http, taskId, currentStage, predecessorRunId, predecessorResultId]);
  const earlier = useAgentDetailResource(load, scope);
  const checkingApprovals = currentStage > 0 && earlier.state === 'loading';
  const canStartStage = canSubmit && !recovering && !earlier.recovering;
  const canKeepGenerate = canSubmit && earlier.detail?.invalidAt === null;
  const clearGenerate = useCallback(() => {
    setGenerateDraft(undefined);
    setGenerateReviewId(undefined);
    setRevertPreviousChanges(false);
    setGenerationFailure(undefined);
    submission.current = undefined;
  }, []);
  useEffect(() => {
    if (!canKeepGenerate) clearGenerate();
  }, [canKeepGenerate, generateDraft, clearGenerate]);
  useEffect(() => () => { submission.current = undefined; }, []);

  const stageDetail = (index: number) => index === currentStage ? current : earlier.detail?.results[index];
  const detail = stageDetail(selected);
  const reviewFor = (item?: AgentCommandDetail) => {
    if (!item) return undefined;
    const saved = savedReviews[item.run.runId];
    const current = item.stageReview;
    return saved && (!current || BigInt(saved.reviewId) >= BigInt(current.reviewId)) ? saved : current;
  };
  const deploying = stages[selected].role === agentRole.deployer;
  const review = deploying ? undefined : reviewFor(detail);
  const analysis = stageDetail(0);
  const plan = stageDetail(1);
  const development = stageDetail(2);
  const latestAnalysis = current.latestAnalysis;
  const latestArchitecture = current.latestArchitecture;
  const approved = (item?: AgentCommandDetail) => !checkingApprovals && !!item && !blockedRuns[item.run.runId] &&
    !!reviewFor(item)?.approved && !hasUnansweredQuestions(reviewFor(item));
  function stageOutdated(item: AgentCommandDetail | undefined, source: AgentCommandDetail | undefined,
    latest: AgentCommandDetail['latestDevelopment'], sourceOutdated = false) {
    if (!item) return false;
    if (item.outdated) return true;
    if (item.predecessorRunId == null && item.predecessorResultId == null) return false;
    if (!item.predecessorRunId || !item.predecessorResultId || sourceOutdated) return true;
    if (latest && (item.predecessorRunId !== latest.runId || item.predecessorResultId !== latest.resultId)) return true;
    if (!source && earlier.state !== 'loading') return true;
    if (source && item.predecessorReviewId !== reviewFor(source)?.reviewId) return true;
    return item.run.codingStage === 'Testing' && (!latest || item.baseRevision !== latest.resultRevision);
  }
  const planOutdated = stageOutdated(plan, analysis, latestAnalysis);
  const developmentOutdated = stageOutdated(development, plan, latestArchitecture, planOutdated);
  const testing = stageDetail(3);
  const testingOutdated = stageOutdated(testing, development, current.latestDevelopment, developmentOutdated);
  const deployed = currentStage === 4 ? current : undefined;
  const skipped = testing?.run.state === agentState.skipped;
  const deploySource = testing;
  const outdated = [false, planOutdated, developmentOutdated, testingOutdated,
    currentStage === 4 && (current.outdated || testingOutdated ||
      current.predecessorReviewId !== reviewFor(testing)?.reviewId)];
  const planSource = latestAnalysis;
  const summaries = stages.map(stage => current.taskStages?.find(item => item.codingStage === stage.key));
  const planning = current.taskStages?.find(item => item.codingStage === 'DeploymentPlanning');
  if (planning?.latestRun && BigInt(planning.latestRun.runId) > BigInt(summaries[4]?.latestRun?.runId ?? '0'))
    summaries[4] = planning;
  const attempt = summaries[selected]?.latestRun;
  const failure = attempt?.state === agentState.failed && attempt.outcomeCode && stageFailures.has(attempt.outcomeCode)
    ? attempt.outcomeCode : undefined;
  const prerequisite = failure === 'CodingPrerequisiteFailed' && detail && detail.run.runId === attempt?.runId
    ? detail.history.find(item => item.eventType === codingProgressEvent && item.stateRevision === detail.run.stateRevision)
    : undefined;
  const pendingStage = summaries.findIndex((stage, index) => index < selected && stage?.hasPendingRun);
  const analysisPending = !!summaries[0]?.hasPendingRun;
  const planPending = !!summaries[1]?.hasPendingRun;
  const designSourceReady = !!analysis && analysis.agentTaskId === taskId &&
    analysis.run.runId === latestAnalysis?.runId && analysis.resultId === latestAnalysis?.resultId &&
    analysis.run.state === agentState.completed && analysis.run.codingStage === 'Analysis';
  const planUpdate = !!latestArchitecture || (plan?.run.state === agentState.completed && !!plan.resultId);
  const stageRunning = summaries[selected]?.hasPendingRun || (!!detail &&
    (activeAgentStates.has(detail.run.state) || detail.run.state === agentState.cancelPending ||
      detail.run.state === agentState.unknown));
  const showAnalysisAction = canStartStage && !stageRunning && selected === 0;
  const showDesignAction = canStartStage && !stageRunning && selected === 1;
  const canDesign = designSourceReady && approved(analysis) && !analysisPending;
  const analysisLabel = t('Agent.Task.StartAnalysis');
  const designLabel = t('Agent.Task.DesignSolution');
  const generateBlocked = analysisPending || planPending || !approved(plan) || !approved(analysis);
  const canPrepareGenerate = canStartStage && !planOutdated &&
    !!latestAnalysis && !!latestArchitecture &&
    plan?.run.state === agentState.completed && plan.run.runId === latestArchitecture.runId &&
    plan.resultId === latestArchitecture.resultId && !!plan.baseRevision && !!plan.answer &&
    !!plan.run.productKeyName && !!plan.run.productVersion;
  const previous = current.latestDevelopment;
  const priorBlocked = !!previous && (!previous.resultRevision || previous.integrationStarted);
  const canGenerate = canPrepareGenerate && !generateBlocked && !priorBlocked && !summaries[2]?.hasPendingRun;
  const showGenerateAction = canStartStage && selected === 2 && !stageRunning;
  const revisionIsCurrent = generateReviewId ? !developmentOutdated && development && reviewFor(development)?.reviewId === generateReviewId &&
    (!current.latestDevelopment || current.latestDevelopment.runId === development.run.runId) : true;
  const latestTesting = summaries[3]?.latestResult;
  const latestResults = summaries.map(stage => stage?.latestResult);
  latestResults[0] = latestAnalysis;
  latestResults[1] = latestArchitecture;
  latestResults[2] = previous;
  const lastTest = summaries[3]?.latestRun;
  const testingFinal = lastTest?.state === agentState.skipped && !!previous && BigInt(lastTest.runId) > BigInt(previous.runId);
  const showTestAction = canStartStage && selected === 3 && !stageRunning && !testingFinal;
  const canTest = !testingFinal && canGenerate && !developmentOutdated && approved(development) &&
    !!previous?.resultRevision && development?.run.runId === previous.runId &&
    development.resultId === previous.resultId && !current.taskStages?.some(stage => stage.hasPendingRun);
  // AgentService prefixes coding answers with eight lines of host evidence.
  const report = testing?.testingResult?.report ?? testing?.answer?.split('\n').slice(8).join('\n').trim();
  const lines = report?.split('\n') ?? [];
  const verdict = testing?.testingResult?.outcome ?? (lines.length > 1 && lines.filter(line => /^Testing:/i.test(line.trimStart())).length === 1
    ? lines.at(-1)?.trim().match(/^Testing: (Passed|Failed|Blocked)$/)?.[1] : undefined);
  const testingScope = (reviewId?: string) => JSON.stringify([previous?.runId, previous?.resultRevision, reviewFor(development)?.reviewId,
    latestTesting?.runId, current.availableTestRevision, current.canGenerateTests, reviewId]);
  const testScope = testingScope(reviewFor(testing)?.reviewId);
  const explorerRun = skipped ? latestTesting?.runId : testing?.run.runId ?? summaries[3]?.latestRun?.runId ?? latestTesting?.runId;
  const currentTesting = !!testing && !testingOutdated && testing.run.runId === latestTesting?.runId;
  const canSkip = canTest && development?.canSkipTesting && !checkingApprovals &&
    development.stageReview?.reviewId === reviewFor(development)?.reviewId;
  const deployReady = skipped ? !testingOutdated && approved(development) && approved(testing) : currentTesting && verdict === 'Passed' && approved(testing) &&
    testing?.stageReview?.reviewId === reviewFor(testing)?.reviewId && !!testing?.testedRevision;
  const deployBlocked = !canStartStage || checkingApprovals ? 'Refresh' :
    current.taskStages?.some(stage => stage.hasPendingRun) || stageRunning ? 'Pending' :
    !deployReady ? 'Approval' :
    !deploySource?.deploymentVersion || !deploySource.deploymentChoices?.length ? 'NotConfigured' : '';
  const latest = latestResults[selected];
  const retry = failure && attempt?.runId === detail?.run.runId && !deploying && !outdated[selected] ? detail : undefined;
  const canRetry = !!retry && canStartStage && !stageRunning && !checkingApprovals &&
    (selected === 3 ? !!retry.testingOptions : !!retry.instructions) &&
    (selected !== 2 || (retry.previousDevelopmentRunId ?? undefined) === previous?.runId) &&
    (selected === 0 || (selected === 1 ? canDesign : selected === 2 ? canGenerate : canTest)) &&
    !current.taskStages?.some(stage => stage.hasPendingRun) && !submitting;
  const canApprove = !deploying && canStartStage && detail?.run.state === agentState.completed && !outdated[selected] &&
    detail.run.runId === latest?.runId && detail.resultId === latest?.resultId &&
    (selected === 0 || (selected === 1 ? canDesign : selected === 2 ? canGenerate : canTest && verdict === 'Passed'));
  const draftIsCurrent = canGenerate && !summaries[2]?.hasPendingRun && generateDraft?.stageReview?.reviewId === reviewFor(plan)?.reviewId &&
    generateDraft?.run.runId === plan.run.runId &&
    generateDraft.latestDevelopment?.runId === previous?.runId &&
    generateDraft.latestDevelopment?.resultRevision === previous?.resultRevision &&
    generateDraft.resultId === plan.resultId && generateDraft.baseRevision === plan.baseRevision && !!revisionIsCurrent;
  const invalidLink = earlier.state === 'ready' && earlier.data.invalidAt !== null && selected <= earlier.data.invalidAt;
  const priorResult = selected > 0 ? summaries[selected - 1]?.latestResult : undefined;
  const needsSource = !(deploying && skipped) && priorResult && priorResult.runId !== stageDetail(selected - 1)?.run.runId;
  const stageLabel = (index: number) => t('Agent.Task.Stage.' + stages[index].key);

  function selectWithKeyboard(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number;
    switch (event.key) {
      case 'ArrowLeft': next = (index + stages.length - 1) % stages.length; break;
      case 'ArrowRight': next = (index + 1) % stages.length; break;
      case 'Home': next = 0; break;
      case 'End': next = stages.length - 1; break;
      default: return;
    }
    event.preventDefault();
    setSelected(next);
    event.currentTarget.parentElement?.querySelectorAll('button')[next]?.focus();
  }

  function openAnalysis() {
    navigate(withQuery('/agentcommand', {
      agentTaskId: taskId, ...(planSource ? { analysisUpdate: '1', previousAnalysisRunId: planSource.runId } : {}),
    }));
  }

  function openPlan() {
    if (!planSource || !canDesign) return;
    navigate(withQuery('/agentcommand', {
      agentTaskId: taskId, analysisRunId: planSource.runId, analysisResultId: planSource.resultId,
      ...(planUpdate ? { planUpdate: '1' } : {}),
    }));
  }

  function openGenerate() {
    if (!canGenerate) return;
    setGenerationFailure(undefined);
    setGenerateReviewId(undefined);
    setRevertPreviousChanges(false);
    setGenerateDraft({ ...plan, stageReview: reviewFor(plan), latestDevelopment: previous });
  }

  function revise(snapshot: AgentCodingStageReviewView) {
    if (!detail || snapshot.reviewId === '0') return;
    if (selected === 3) {
      setTestingDraft(testingScope(snapshot.reviewId));
      return;
    }
    if (selected === 2) {
      if (!canGenerate) return;
      openGenerate();
      setGenerateReviewId(snapshot.reviewId);
      return;
    }
    if (selected === 1 && (!planSource || !canDesign)) return;
    navigate(withQuery('/agentcommand', {
      agentTaskId: taskId, revisionRunId: detail.run.runId, revisionReviewId: snapshot.reviewId,
      ...(selected === 1 && planSource ? { analysisRunId: planSource.runId, analysisResultId: planSource.resultId } : {}),
    }));
  }

  async function retryStage() {
    if (!retry || !canRetry || retryRunId !== retry.run.runId || sending.current ||
      !retry.run.productKeyName || !retry.run.productVersion) return;
    const identity = 'retry/' + retry.run.runId;
    const key = submission.current?.identity === identity ? submission.current.key : crypto.randomUUID();
    submission.current = { identity, key };
    sending.current = true;
    setSubmitting(true);
    try {
      const run = await submitAgentCommand(http, key, {
        type: agentCommand.coding, agent: stages[selected].role,
        instructions: selected === 3 ? 'Verify the approved Developer result.' : retry.instructions ?? '',
        context: {
          agentTaskId: taskId, productKeyName: retry.run.productKeyName, productVersion: retry.run.productVersion,
          predecessorRunId: retry.predecessorRunId ?? undefined, predecessorResultId: retry.predecessorResultId ?? undefined,
          predecessorReviewId: retry.predecessorReviewId ?? undefined, revisionReviewId: retry.revisionReviewId ?? undefined,
          baseRevision: selected >= 2 ? retry.baseRevision ?? undefined : undefined,
          previousDevelopmentRunId: retry.previousDevelopmentRunId ?? undefined,
          previousDevelopmentRevision: retry.previousDevelopmentRunId ? previous?.resultRevision ?? undefined : undefined,
          revertPreviousChanges: retry.revertPreviousChanges, testingOptions: retry.testingOptions ?? undefined,
        },
      });
      if (submission.current?.key !== key) return;
      submission.current = undefined;
      setRetryRunId(undefined);
      toast.success(t('Agent.Command.Submitted'));
      navigate(withQuery('/agentexecutiondetail', { runId: run.runId }));
    } catch (error) {
      if (submission.current?.key !== key) return;
      toast.error(errorMessage(error, true));
      refresh();
    } finally {
      sending.current = false;
      setSubmitting(false);
    }
  }

  async function submitTesting(options: TestingOptions) {
    if (testScope !== testingDraft || !canTest || sending.current || !previous.resultRevision ||
      !development.run.productKeyName || !development.run.productVersion) return;
    const revisionReviewId = currentTesting && review?.decision === 'RevisionRequested' ? review.reviewId : undefined;
    const context = {
      agentTaskId: taskId, productKeyName: development.run.productKeyName, productVersion: development.run.productVersion,
      predecessorRunId: previous.runId, predecessorResultId: previous.resultId,
      predecessorReviewId: reviewFor(development)?.reviewId, baseRevision: previous.resultRevision, revisionReviewId,
      testingOptions: { ...options, previousRunId: latestTesting?.runId },
    };
    const identity = JSON.stringify(context);
    const key = submission.current?.identity === identity ? submission.current.key : crypto.randomUUID();
    submission.current = { identity, key };
    sending.current = true;
    setSubmitting(true);
    try {
      const run = await submitAgentCommand(http, key, {
        type: agentCommand.coding, agent: agentRole.tester, instructions: 'Verify the approved Developer result.', context,
      });
      if (submission.current?.key !== key) return;
      submission.current = undefined;
      toast.success(t('Agent.Command.Submitted'));
      navigate(withQuery('/agentexecutiondetail', { runId: run.runId }));
    } catch (error) {
      if (submission.current?.key !== key) return;
      toast.error(errorMessage(error, true));
      refresh();
    } finally {
      sending.current = false;
      setSubmitting(false);
    }
  }

  async function skipTesting() {
    if (!canSkip || sending.current || !development?.resultId || !development.stageReview ||
      skipDraft?.scope !== testScope || !skipDraft.reason.trim()) return;
    sending.current = true;
    setSubmitting(true);
    try {
      const saved = await saveAgentCodingStageReview(http, {
        runId: development.run.runId, resultId: development.resultId, previousReviewId: development.stageReview.reviewId,
        latestTestingRunId: summaries[3]?.latestRun?.runId ?? latestTesting?.runId ?? '0',
        skipTesting: true, decision: 'Approved', answers: [], feedback: skipDraft.reason.trim(),
      });
      if (saved.sourceRunId) navigate(withQuery('/agentexecutiondetail', { runId: saved.sourceRunId }));
    } catch (error) {
      toast.error(errorMessage(error, true));
    } finally {
      sending.current = false;
      setSubmitting(false);
      setSkipDraft(undefined);
      refresh();
    }
  }

  async function submitGenerate() {
    if (!draftIsCurrent || sending.current || !generateDraft?.resultId || !generateDraft.baseRevision) return;
    const source = generateDraft.run;
    if (!source.productKeyName || !source.productVersion) return;

    sending.current = true;
    setSubmitting(true);
    setGenerationFailure(undefined);
    const resultId = generateDraft.resultId;
    const prior = generateDraft.latestDevelopment;
    const identity = JSON.stringify([prior?.runId, prior?.resultRevision, revertPreviousChanges,
      resultId, generateDraft.stageReview?.reviewId, generateReviewId]);
    const key = submission.current?.identity === identity ? submission.current.key : crypto.randomUUID();
    submission.current = { identity, key };
    try {
      const run = await submitAgentCommand(http, key, {
        type: agentCommand.coding, agent: agentRole.developer, instructions: 'Implement the reviewed Architecture result.',
        context: {
          agentTaskId: taskId, productKeyName: source.productKeyName, productVersion: source.productVersion,
          predecessorRunId: source.runId, predecessorResultId: resultId,
          predecessorReviewId: generateDraft.stageReview?.reviewId,
          baseRevision: generateDraft.baseRevision,
          revisionReviewId: generateReviewId,
          previousDevelopmentRunId: prior?.runId,
          previousDevelopmentRevision: prior?.resultRevision ?? undefined,
          revertPreviousChanges: prior ? revertPreviousChanges : undefined,
        },
      });
      if (submission.current?.key !== key) return;
      clearGenerate();
      toast.success(t('Agent.Command.Submitted'));
      navigate(withQuery('/agentexecutiondetail', { runId: run.runId }));
    } catch (error) {
      if (submission.current?.key !== key) return;
      if (error instanceof ApiFailure && [401, 403, 404].includes(error.status)) {
        clearGenerate();
        toast.error(errorMessage(error, true));
        refresh();
      } else setGenerationFailure(error);
    } finally {
      sending.current = false;
      setSubmitting(false);
    }
  }

  return <PageGroup title={t('Agent.Task.Stages')}>
    <div role="tablist" aria-label={t('Agent.Task.Stages')} className="relative z-10 flex flex-wrap gap-1 px-2">
      {stages.map((stage, index) => <Button key={stage.key} id={id + '-tab-' + index} role="tab"
        aria-selected={selected === index} aria-controls={id + '-panel'} tabIndex={selected === index ? 0 : -1}
        className={selected === index ? 'relative -mb-px rounded-b-none' : 'rounded-b-none'}
        variant={selected === index ? 'primary' : 'outline'} onClick={() => setSelected(index)}
        onKeyDown={event => selectWithKeyboard(event, index)}>
        {stageLabel(index)}
        {outdated[index] && <span className="rounded border border-current px-1.5 text-xs">{t('Agent.Task.Outdated')}</span>}
      </Button>)}
    </div>
    <section id={id + '-panel'} role="tabpanel" aria-labelledby={id + '-tab-' + selected}
      className="min-w-0 overflow-hidden rounded-md border border-primary/50 bg-card">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted p-3">
        <div>
          <dl className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
            <div className="flex gap-1.5"><dt className="font-bold">{t('Agent.Command.Task')}</dt><dd>{taskId}</dd></div>
            {detail && <>
              <div className="flex gap-1.5"><dt className="font-bold">{t('Agent.Execution.Run')}</dt>
                <dd>{detail.run.runId === current.run.runId ? detail.run.runId :
                  <Link className="underline" to={withQuery('/agentexecutiondetail', { runId: detail.run.runId })}>{detail.run.runId}</Link>}</dd>
              </div>
              <div className="flex gap-1.5"><dt className="font-bold">{t('Status', undefined, 'Core')}</dt>
                <dd>{t('Agent.Execution.State.' + detail.run.state)}</dd>
              </div>
              <div className="flex gap-1.5"><dt className="font-bold">{t('Agent.Command.InputTokens')}</dt>
                <dd>{detail.run.inputTokens == null ? '—' : number.format(BigInt(detail.run.inputTokens))}</dd>
              </div>
              <div className="flex gap-1.5"><dt className="font-bold">{t('Agent.Command.OutputTokens')}</dt>
                <dd>{detail.run.outputTokens == null ? '—' : number.format(BigInt(detail.run.outputTokens))}</dd>
              </div>
              {review && <div className="flex gap-1.5">
                <dt className="font-bold">{t('Agent.Changes.Approval')}</dt>
                <dd>{t(review.approved ? 'Agent.StageReview.Approved' : 'Agent.StageReview.Unapproved')}</dd>
              </div>}
            </>}
          </dl>
        </div>
        <div className="flex flex-wrap gap-2">
          {retry && canSubmit && <Button variant="primary" disabled={!canRetry} onClick={() => setRetryRunId(retry.run.runId)}>
            {t('Agent.Task.RetryStage')}
          </Button>}
          {showAnalysisAction && !retry && <Button variant="primary" onClick={openAnalysis}>
            {planSource ? t('Agent.Task.UpdateAction', { action: analysisLabel }) : analysisLabel}
          </Button>}
          {showDesignAction && !retry && <Button variant="primary" disabled={!canDesign} onClick={openPlan}>
            {designLabel}
          </Button>}
          {showGenerateAction && !retry &&
            <Button variant="primary" disabled={!canGenerate} onClick={openGenerate}>
            {t('Agent.Task.Generate')}
          </Button>}
          {showTestAction && !retry && <Button variant="primary" disabled={!canTest || submitting || !!(testing && blockedRuns[testing.run.runId])}
            onClick={() => setTestingDraft(testScope)}>
            {t('Agent.Task.StartTesting')}
          </Button>}
          {showTestAction && canSkip && <Button disabled={submitting} onClick={() => setSkipDraft({ scope: testScope, reason: '' })}>
            {t('Agent.Task.SkipTesting')}
          </Button>}
          {selected === 3 && explorerRun && <Button onClick={() => setExplorer(explorerRun)}>{t('Testing.Explore')}</Button>}
          {selected === 3 && testing?.answer && currentTesting && (verdict === 'Failed' || verdict === 'Blocked' || !verdict) && canGenerate &&
            <Button onClick={() => setSelected(2)}>{t('Agent.Task.ReturnDevelopment')}</Button>}
          {deploying && canSubmit && deploySource && <DeployDialog testing={deploySource} blocked={deployBlocked} refresh={refresh} retry={!!failure}
            plan={deployed} outdated={!!outdated[selected] || attempt?.runId !== deployed?.run.runId} />}
          <span className="contents" ref={setApprovalSlot} />
          {detail && <Button onClick={() => setDetailsOpen(true)}>{t('Common.Details')}</Button>}
          {selected === currentStage && currentActions}
        </div>
      </header>
      <div className="grid gap-3 p-3">
        {failure && <p role="alert" className="break-words text-sm text-destructive">
          {prerequisiteLabel(prerequisite?.reasonCode, t) ?? t('Agent.Task.' + failure)}
        </p>}
        {detail?.run.state === agentState.waitingForExecutor && detail.run.outcomeCode === agentReason.defaultExecutorInvalid &&
          <p role="status" className="break-words text-sm">{t('Agent.Reason.' + agentReason.defaultExecutorInvalid)}</p>}
        {(selected === 3 || deploying) && skipped && <p role="status" className="break-words text-sm">
          <strong>{t('Agent.Event.TestingSkipped')}</strong> · {testing?.stageReview?.feedback}
        </p>}
        {selected === 3 && <>
          {(testing?.baseRevision || canTest) && <p className="break-all text-sm">
            {t('Agent.Task.TestRevision')} · {testing?.baseRevision ?? previous?.resultRevision}
          </p>}
          {!skipped && testing?.testingResult && <TestingSummary result={testing.testingResult} />}
          {!skipped && testing?.answer && !testing.testingResult && <strong role="status">{t('Agent.Task.Testing.' + (verdict ?? 'Blocked'))}</strong>}
        </>}
        {deploying && canSubmit && deployBlocked && <p role="status">{t('Agent.Deploy.' + deployBlocked)}</p>}
        {detail && <CodexActivity detail={detail} />}
        {attempt && attempt.runId !== detail?.run.runId && <p className="break-words text-sm">
          <Link className="text-primary underline" to={withQuery('/agentexecutiondetail', { runId: attempt.runId })}>
            {t('Agent.Task.LatestAttempt')} #{attempt.runId}
          </Link> · <RunStatus run={attempt} />
        </p>}
        {latest && latest.runId !== detail?.run.runId && latest.runId !== attempt?.runId &&
          <Link className="break-words text-sm text-primary underline" to={withQuery('/agentexecutiondetail', { runId: latest.runId })}>
            {t('Agent.Task.LastResult', { runId: latest.runId })}
          </Link>}
        {pendingStage >= 0 ? <p role="status" className="text-sm">
          {t('Agent.Task.WaitForStage', { stage: stageLabel(pendingStage) })}
        </p> : selected === 2 && priorBlocked ? <p role="status" className="text-sm">{t('Agent.Task.PreviousBlocked')}</p>
          : needsSource && priorResult ? <Link className="break-words text-sm text-primary underline"
          to={withQuery('/agentexecutiondetail', { runId: priorResult.runId })}>
          {t('Agent.Task.OpenSource', { stage: stageLabel(selected - 1), runId: priorResult.runId })}
        </Link> : ((showDesignAction && !canDesign) || (showGenerateAction && !canGenerate && !planOutdated) ||
            (showTestAction && !canTest && !testingOutdated)) &&
          <p role="status" className="text-sm">
            {checkingApprovals ? t('Common.Loading') : t('Agent.StageReview.StageBlocked', { stage: stageLabel(selected - 1) })}
          </p>}
        {selected === 2 && detail?.revertRevision && <p className="break-all text-sm">
          {t('Agent.Event.PreviousChangesReverted')} · {detail.revertRevision}
        </p>}
        {outdated[selected] && <p role="status" className="rounded border border-current px-3 py-2 text-sm">
          <strong>{t('Agent.Task.Outdated')}</strong>{' '}
          {t('Agent.Task.Outdated' + stages[selected].key)}
        </p>}
        <AgentStageAttachments taskId={taskId} canEdit={false}
          canSetActive={canStartStage && !submitting && !current.taskStages?.some(stage => stage.hasPendingRun)} />
        {earlier.state === 'error' && <StatusPanel kind="error" error={earlier.error} retry={earlier.refresh} />}
        {stages.map((_, index) => {
          const item = stageDetail(index);
          const stageReview = reviewFor(item);
          if (stages[index].role === agentRole.deployer || !item?.resultId || !stageReview || item.run.state === agentState.skipped) return null;
          const currentResult = !outdated[index] && item.run.runId === latestResults[index]?.runId &&
            item.resultId === latestResults[index]?.resultId;
          const canRevise = currentResult && !summaries[index]?.hasPendingRun &&
            (index === 0 || (index === 1 ? canDesign : index === 2 ? canGenerate : canTest));
          return <div key={item.run.runId + ':' + item.resultId} hidden={index !== selected}>
            <AgentStageReview runId={item.run.runId} resultId={item.resultId} review={stageReview} canEdit={canStartStage && currentResult}
              testingFindings={index === 2 && currentTesting && verdict === 'Failed' ? report : undefined}
              onBlocked={onBlocked} approvalSlot={index === selected && canApprove ? approvalSlot : null}
              onSaved={saved => {
                setSavedReviews(previous => ({ ...previous, [item.run.runId]: saved }));
                if (index < currentStage || item.run.codingStage === 'Testing') refresh();
              }}
              onRevise={index === selected && canRevise ? revise : undefined} />
          </div>;
        })}
        {detail?.appliedStageReview && <details className="grid min-w-0 text-sm">
          <summary>{t('Agent.StageReview.Applied', { runId: detail.appliedStageReview.sourceRunId ?? '' })}</summary>
          <DefinitionList items={detail.appliedStageReview.questions.flatMap<[string, string]>((question, index) => {
            const answer = detail.appliedStageReview?.answers[index];
            return answer ? [[question.question, answer]] : [];
          })} />
          {detail.appliedStageReview.feedback && <p className="whitespace-pre-wrap break-words">{detail.appliedStageReview.feedback}</p>}
        </details>}
        {detail ? deploying ? <DeploymentResult key={detail.run.runId} detail={detail} resolve={canStartStage ? refresh : undefined} /> : detail.run.state === agentState.skipped ? null : detail.answer
          ? <div className="whitespace-pre-wrap break-words text-sm">{detail.testingResult?.report ?? detail.answer}</div>
          : <p className="text-sm text-muted-foreground">{t(activeAgentStates.has(detail.run.state)
            ? 'Agent.Execution.NoAnswer' : 'Agent.Execution.AnswerUnavailable')}</p>
          : selected < currentStage && earlier.state === 'loading' ? <StatusPanel kind="loading" />
            : selected < currentStage && earlier.state === 'error' ? null
            : invalidLink ? <p role="alert" className="text-sm">{t('Agent.Task.StageLinkInvalid')}</p>
            : !attempt && <p className="text-sm text-muted-foreground">{t('Agent.Task.StageEmpty')}</p>}
      </div>
      {testingDraft && development && previous?.resultRevision && <StartTesting
        development={development} revision={previous.resultRevision} generated={current.availableTestRevision}
        canGenerate={current.canGenerateTests === true} pending={submitting} current={canTest && testingDraft === testScope}
        onClose={() => { if (!sending.current) setTestingDraft(undefined); }} onSubmit={options => void submitTesting(options)} />}
      {explorer && <TestingResultExplorer taskId={taskId} initialRunId={explorer} onClose={() => setExplorer(undefined)} />}
      {retry && retryRunId === retry.run.runId && <Modal title={t('Agent.Task.RetryStage')}
        onClose={() => { if (!sending.current) setRetryRunId(undefined); }}>
        <div className="grid gap-3">
          <p>{t('Agent.Task.RetryConfirm')}</p>
          <p className="break-all">{stageLabel(selected)} · #{retryRunId}</p>
          {retry.baseRevision && <p className="break-all">{t('Agent.Execution.Revision')} · {retry.baseRevision}</p>}
          {selected === 2 && <div className="max-h-72 overflow-auto whitespace-pre-wrap break-words text-sm">{plan?.answer}</div>}
          {retry.revisionReviewId && retry.appliedStageReview?.feedback && <PageGroup title={t('Agent.StageReview.Feedback')}>
            <p className="whitespace-pre-wrap break-words">{retry.appliedStageReview.feedback}</p>
          </PageGroup>}
          {retry.revertRevision ? <p className="break-all">{t('Agent.Execution.Revision')} · {retry.revertRevision}</p>
            : retry.revertPreviousChanges && <p>{t('Agent.Task.RevertHint')}</p>}
          <Button variant="primary" disabled={!canRetry} onClick={retryStage}>
            {t(selected === 2 ? 'Agent.Task.SubmitGenerate' : 'Agent.Task.RetryStage')}
          </Button>
        </div>
      </Modal>}
      {skipDraft && canSkip && skipDraft.scope === testScope && <Modal title={t('Agent.Task.SkipTesting')}
        onClose={() => { if (!sending.current) setSkipDraft(undefined); }}>
        <div className="grid gap-3">
          <p className="break-all">{t('Agent.Task.TestRevision')} · {previous?.resultRevision}</p>
          <TextAreaField label={t('Agent.Task.SkipReason')} value={skipDraft.reason} maxLength={500} rows={3}
            onChange={reason => setSkipDraft({ ...skipDraft, reason })} />
          <Button disabled={submitting || !skipDraft.reason.trim()} onClick={skipTesting}>{t('Agent.Task.ConfirmSkip')}</Button>
        </div>
      </Modal>}
      {canKeepGenerate && generateDraft && <Modal title={t(generateReviewId ? 'Agent.StageReview.RequestRevision' : 'Agent.Task.Generate')} workspace
        onClose={() => { if (!sending.current) setGenerateDraft(undefined); }}>
        <div className="grid gap-3">
          <DefinitionList items={[
            [t('Agent.Command.Task'), taskId],
            [t('Agent.Command.Predecessor'), generateDraft.run.runId],
            [t('Agent.Command.SourceResult'), generateDraft.resultId],
            [t('Agent.Execution.Revision'), generateDraft.baseRevision],
          ]} />
          <div className="max-h-72 overflow-auto whitespace-pre-wrap break-words text-sm">{generateDraft.answer}</div>
          {generateReviewId && review?.feedback && <PageGroup title={t('Agent.StageReview.Feedback')}>
            <p className="whitespace-pre-wrap break-words">{review.feedback}</p>
          </PageGroup>}
          <CheckField label={t('Agent.Task.RevertPrevious')} value={revertPreviousChanges}
            disabled={!generateDraft.latestDevelopment || !draftIsCurrent || submitting} onChange={setRevertPreviousChanges} />
          {generateDraft.latestDevelopment && <div className="grid gap-1 break-all text-sm">
            <p>{t('Agent.Task.PreviousRun', { runId: generateDraft.latestDevelopment.runId })} · {generateDraft.latestDevelopment.resultRevision}</p>
            <p className="break-normal">{t(revertPreviousChanges ? 'Agent.Task.RevertHint' : 'Agent.Task.ContinueHint')}</p>
          </div>}
          <AgentStageAttachments taskId={taskId} canEdit={draftIsCurrent && !submitting} />
          {!draftIsCurrent && <p role="status" className="text-sm">
            {t(checkingApprovals ? 'Common.Loading' : 'Agent.Task.Outdated')}
          </p>}
          {generationFailure != null && <StatusPanel kind="error" error={generationFailure} />}
          <Button variant="primary" disabled={submitting || !draftIsCurrent} onClick={() => void submitGenerate()}>
            {t(generateReviewId ? 'Agent.StageReview.SubmitRevision' : 'Agent.Task.SubmitGenerate')}
          </Button>
        </div>
      </Modal>}
      {detail && detailsOpen && <Modal title={t('Agent.Execution.Detail')} workspace onClose={() => setDetailsOpen(false)}>
        <div className="max-h-[70vh] overflow-auto">{renderDetails(detail)}</div>
      </Modal>}
    </section>
  </PageGroup>;
}
