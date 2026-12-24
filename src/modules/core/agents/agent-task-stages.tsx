import { useCallback, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useSession } from '@/app/session';
import { useGlobalization } from '@/shared/globalization';
import type { DocumentVersionPin } from '@/shared/document-operations';
import { withQuery } from '@/shared/http';
import { useResource } from '@/shared/resource';
import { DefinitionList, PageGroup, StatusPanel } from '@/shared/ui/page';
import { Button, Modal } from '@/shared/ui/primitives';
import { toast } from '@/shared/ui/toasts';
import { activeAgentStates, getAgentCommand, submitAgentCommand, type AgentCommandDetail, type AgentStageReviewView } from './agent-command-api';

import { AgentStageAttachments } from './agent-stage-attachments';
import { AgentStageReview, hasUnansweredQuestions } from './agent-stage-review';

const stages = [
  { key: 'Analysis', role: 'AnalystAgent' },
  { key: 'Architecture', role: 'ArchitectAgent' },
  { key: 'Development', role: 'DeveloperAgent' },
] as const;

export function agentStageIndex(role: string | null | undefined) {
  return stages.findIndex(stage => stage.role === role);
}

export function AgentTaskStages({ current, taskId, canStartStage, currentActions, renderDetails }: {
  current: AgentCommandDetail;
  taskId: string;
  canStartStage: boolean;
  currentActions: ReactNode;
  renderDetails: (detail: AgentCommandDetail) => ReactNode;
}) {
  const { http } = useSession();
  const { t } = useGlobalization();
  const navigate = useNavigate();
  const id = useId();
  const currentStage = agentStageIndex(current.run.agentDefinitionKey);
  const [selected, setSelected] = useState(currentStage);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [generateDraft, setGenerateDraft] = useState<AgentCommandDetail>();
  const [generateReviewId, setGenerateReviewId] = useState<string>();
  const [generatePins, setGeneratePins] = useState<readonly DocumentVersionPin[]>([]);
  const [generatePinsChanged, setGeneratePinsChanged] = useState(false);
  const [savedReviews, setSavedReviews] = useState<Record<string, AgentStageReviewView>>({});
  const [submitting, setSubmitting] = useState(false);
  const [generationFailure, setGenerationFailure] = useState<unknown>();
  const submission = useRef<{ identity: string; key: string } | undefined>(undefined);
  const sending = useRef(false);
  const { predecessorRunId, predecessorResultId } = current;
  const load = useCallback(async (signal: AbortSignal) => {
    const earlier: AgentCommandDetail[] = [];
    let runId = predecessorRunId;
    let resultId = predecessorResultId;
    for (let index = currentStage - 1; index >= 0 && runId && resultId; index--) {
      const source = await getAgentCommand(http, runId, signal);
      if (source.agentTaskId !== taskId || source.run.runId !== runId ||
        source.resultId !== resultId || source.run.agentDefinitionKey !== stages[index].role) {
        return { results: earlier, invalidAt: index };
      }
      earlier[index] = source;
      runId = source.predecessorRunId;
      resultId = source.predecessorResultId;
    }
    return { results: earlier, invalidAt: null };
  }, [currentStage, http, predecessorResultId, predecessorRunId, taskId]);
  const earlier = useResource(load);
  const stageDetail = (index: number) => index === currentStage ? current :
    earlier.state === 'ready' ? earlier.data.results[index] : undefined;
  const detail = stageDetail(selected);
  const reviewFor = (item?: AgentCommandDetail) => {
    if (!item) return undefined;
    const saved = savedReviews[item.run.runId];
    const current = item.stageReview;
    return saved && (!current || BigInt(saved.reviewId) >= BigInt(current.reviewId)) ? saved : current;
  };
  const review = reviewFor(detail);
  const analysis = stageDetail(0);
  const plan = stageDetail(1);
  const development = stageDetail(2);
  const latestAnalysis = current.latestAnalysis;
  const latestArchitecture = current.latestArchitecture;
  const planOutdated = !!plan && !!latestAnalysis &&
    (plan.predecessorRunId !== latestAnalysis.runId || plan.predecessorResultId !== latestAnalysis.resultId);
  const developmentOutdated = !!development && (planOutdated || (!!latestArchitecture &&
    (development.predecessorRunId !== latestArchitecture.runId ||
      development.predecessorResultId !== latestArchitecture.resultId)));
  const outdated = [false, planOutdated, developmentOutdated];
  const planSource = latestAnalysis ?? (analysis?.run.state === 'Completed' && analysis.resultId
    ? { runId: analysis.run.runId, resultId: analysis.resultId } : undefined);
  const otherAnalysisRunId = planSource?.runId !== analysis?.run.runId &&
    (currentStage === 0 || earlier.state === 'ready') ? planSource?.runId : undefined;
  const loadOtherAnalysis = useCallback((signal: AbortSignal) => otherAnalysisRunId
    ? getAgentCommand(http, otherAnalysisRunId, signal)
    : Promise.resolve(undefined), [http, otherAnalysisRunId]);
  const otherAnalysis = useResource(loadOtherAnalysis);
  const designSource = analysis?.run.runId === planSource?.runId ? analysis :
    otherAnalysis.state === 'ready' ? otherAnalysis.data : undefined;
  const designSourceReady = !!designSource && designSource.agentTaskId === taskId &&
    designSource.run.runId === planSource?.runId && designSource.resultId === planSource?.resultId &&
    designSource.run.state === 'Completed' && designSource.run.agentDefinitionKey === stages[0].role;
  const designBlocked = designSourceReady && hasUnansweredQuestions(reviewFor(designSource));
  const planUpdate = !!latestArchitecture || (plan?.run.state === 'Completed' && !!plan.resultId);
  const stageRunning = !!detail && (activeAgentStates.has(detail.run.state) || detail.run.state === 'CancelPending');
  const showAnalysisAction = canStartStage && !stageRunning && selected === 0;
  const showDesignAction = canStartStage && !stageRunning && selected === 1 && !!planSource;
  const canDesign = designSourceReady && !designBlocked;
  const analysisLabel = t('Agent.Task.StartAnalysis');
  const designLabel = t('Agent.Task.DesignSolution');
  const generateBlocked = hasUnansweredQuestions(reviewFor(plan));
  const canPrepareGenerate = canStartStage && !planOutdated &&
    !!latestAnalysis && !!latestArchitecture &&
    plan?.run.state === 'Completed' && plan.run.runId === latestArchitecture.runId &&
    plan.resultId === latestArchitecture.resultId && !!plan.revision && !!plan.answer &&
    !!plan.run.taskId && !!plan.run.productKeyName && !!plan.run.productVersion;
  const canGenerate = canPrepareGenerate && !generateBlocked;
  const planAlreadyImplemented = !!plan && current.latestDevelopment?.predecessorRunId === plan.run.runId;
  const revisionIsCurrent = generateReviewId ? development && reviewFor(development)?.reviewId === generateReviewId &&
    (!current.latestDevelopment || current.latestDevelopment.runId === development.run.runId) : !planAlreadyImplemented;
  const draftIsCurrent = canGenerate && generateDraft?.run.runId === plan.run.runId &&
    generateDraft.resultId === plan.resultId && generateDraft.revision === plan.revision && !!revisionIsCurrent;
  const invalidLink = earlier.state === 'ready' && earlier.data.invalidAt !== null && selected <= earlier.data.invalidAt;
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
    setGeneratePins(plan.documentVersions ?? []);
    setGeneratePinsChanged(false);
    setGenerateDraft(plan);
  }

  function revise(snapshot: AgentStageReviewView) {
    if (!detail || snapshot.reviewId === '0') return;
    if (selected === 2) {
      if (!canGenerate) return;
      openGenerate();
      setGenerateReviewId(snapshot.reviewId);
      setGeneratePins(detail.documentVersions ?? []);
      setGeneratePinsChanged(true);
      return;
    }
    if (selected === 1 && (!planSource || !canDesign)) return;
    navigate(withQuery('/agentcommand', {
      agentTaskId: taskId, revisionRunId: detail.run.runId, revisionReviewId: snapshot.reviewId,
      ...(selected === 1 && planSource ? { analysisRunId: planSource.runId, analysisResultId: planSource.resultId } : {}),
    }));
  }

  async function submitGenerate() {
    if (!draftIsCurrent || sending.current || !generateDraft?.resultId || !generateDraft.revision) return;
    const source = generateDraft.run;
    if (!source.taskId || !source.productKeyName || !source.productVersion) return;

    sending.current = true;
    setSubmitting(true);
    setGenerationFailure(undefined);
    const resultId = generateDraft.resultId;
    const identity = JSON.stringify([resultId, generateReviewId, generatePinsChanged ? generatePins : null]);
    const key = submission.current?.identity === identity ? submission.current.key : crypto.randomUUID();
    submission.current = { identity, key };
    try {
      const run = await submitAgentCommand(http, key, {
        type: 'CodingCommand', agent: 'DeveloperAgent', instructions: 'Implement the reviewed Architecture result.',
        context: {
          agentTaskId: taskId, productKeyName: source.productKeyName, productVersion: source.productVersion,
          taskId: source.taskId, predecessorRunId: source.runId, predecessorResultId: resultId,
          revision: generateDraft.revision,
          revisionReviewId: generateReviewId,
          documentVersions: generatePinsChanged ? [...generatePins] : undefined,
        },
      });
      setGenerateDraft(undefined);
      submission.current = undefined;
      toast.success(t('Agent.Command.Submitted'));
      navigate(withQuery('/agentexecutiondetail', { runId: run.runId }));
    } catch (error) {
      setGenerationFailure(error);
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
            </>}
          </dl>
        </div>
        <div className="flex flex-wrap gap-2">
          {showAnalysisAction && <Button variant="primary" onClick={openAnalysis}>
            {planSource ? t('Agent.Task.UpdateAction', { action: analysisLabel }) : analysisLabel}
          </Button>}
          {showDesignAction && <Button variant="primary" disabled={!canDesign} onClick={openPlan}>
            {planUpdate ? t('Agent.Task.UpdateAction', { action: designLabel }) : designLabel}
          </Button>}
          {selected === 2 && !stageRunning && canPrepareGenerate && !planAlreadyImplemented &&
            <Button variant="primary" disabled={generateBlocked} onClick={openGenerate}>
            {t('Agent.Task.Generate')}
          </Button>}
          {detail && <Button onClick={() => setDetailsOpen(true)}>{t('Common.Details')}</Button>}
          {selected === currentStage && currentActions}
        </div>
      </header>
      <div className="grid gap-3 p-3">
        {((showDesignAction && designBlocked) ||
          (selected === 2 && !stageRunning && canPrepareGenerate && !planAlreadyImplemented && generateBlocked)) &&
          <p role="status" className="text-sm">{t('Agent.StageReview.StageBlocked', { stage: stageLabel(selected - 1) })}</p>}
        {outdated[selected] && <p role="status" className="rounded border border-current px-3 py-2 text-sm">
          <strong>{t('Agent.Task.Outdated')}</strong>{' '}
          {t(selected === 1 ? 'Agent.Task.OutdatedArchitecture' : 'Agent.Task.OutdatedDevelopment')}
        </p>}
        {!!detail?.documentVersions?.length && <section aria-label={t('Agent.Task.PinnedInputs')}>
          <h3 className="text-sm font-semibold">{t('Agent.Task.PinnedInputs')}</h3>
          <ul className="text-sm">
            {detail.documentVersions.map(pin => <li key={pin.documentObjectId}>
              <a className="underline" href={withQuery('/api/document/downloadobjectdocument', {
                objectType: 'AgentTask', objectId: taskId, documentObjectId: pin.documentObjectId, versionId: pin.versionId,
              })}>
                {t('Agent.Task.DocumentVersion', { documentId: pin.documentObjectId, versionId: pin.versionId })}
              </a>
            </li>)}
          </ul>
        </section>}
        {stages.map((_, index) => {
          const item = stageDetail(index);
          const stageReview = reviewFor(item);
          if (!item?.resultId || !stageReview) return null;
          const canRevise = (index === 0 && item.run.runId === latestAnalysis?.runId) ||
            (index === 1 && item.run.runId === latestArchitecture?.runId && canDesign) ||
            (index === 2 && canGenerate && (!current.latestDevelopment || item.run.runId === current.latestDevelopment.runId));
          return <div key={item.run.runId + ':' + item.resultId} hidden={index !== selected}>
            <AgentStageReview runId={item.run.runId} resultId={item.resultId} review={stageReview} canEdit={canStartStage}
              onSaved={saved => setSavedReviews(previous => ({ ...previous, [item.run.runId]: saved }))}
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
        {detail ? detail.answer
          ? <div className="whitespace-pre-wrap break-words text-sm">{detail.answer}</div>
          : <p className="text-sm text-muted-foreground">{t(activeAgentStates.has(detail.run.state)
            ? 'Agent.Execution.NoAnswer' : 'Agent.Execution.AnswerUnavailable')}</p>
          : selected < currentStage && earlier.state === 'loading' ? <StatusPanel kind="loading" />
            : selected < currentStage && earlier.state === 'error' ? <StatusPanel kind="error" error={earlier.error} retry={earlier.refresh} />
            : invalidLink ? <p role="alert" className="text-sm">{t('Agent.Task.StageLinkInvalid')}</p>
            : <p className="text-sm text-muted-foreground">{t('Agent.Task.StageEmpty')}</p>}
      </div>
      {generateDraft && <Modal title={t(generateReviewId ? 'Agent.StageReview.RequestRevision' : 'Agent.Task.Generate')} workspace
        onClose={() => { if (!sending.current) setGenerateDraft(undefined); }}>
        <div className="grid gap-3">
          <DefinitionList items={[
            [t('Agent.Command.Task'), taskId],
            [t('Agent.Command.Predecessor'), generateDraft.run.runId],
            [t('Agent.Command.SourceResult'), generateDraft.resultId],
            [t('Agent.Execution.Revision'), generateDraft.revision],
          ]} />
          <div className="max-h-72 overflow-auto whitespace-pre-wrap break-words text-sm">{generateDraft.answer}</div>
          {generateReviewId && review?.feedback && <PageGroup title={t('Agent.StageReview.Feedback')}>
            <p className="whitespace-pre-wrap break-words">{review.feedback}</p>
          </PageGroup>}
          <AgentStageAttachments taskId={taskId} pins={generatePins} canEdit={draftIsCurrent && !submitting}
            inherited={(generateReviewId ? development?.documentVersions : generateDraft.documentVersions) ?? []}
            onChange={next => { setGeneratePins(next); setGeneratePinsChanged(true); }} />
          {generatePinsChanged && <p role="status">{t('Agent.StageReview.AttachmentChanges')}</p>}
          {!draftIsCurrent && <p role="status" className="text-sm">{t('Agent.Task.Outdated')}</p>}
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
