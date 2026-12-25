import { useCallback, useRef, useState } from 'react';
import { useSession } from '@/app/session';
import { useGlobalization } from '@/shared/globalization';
import type { DocumentVersionPin } from '@/shared/document-operations';
import { useResource } from '@/shared/resource';
import { DefinitionList, PageGroup, StatusPanel } from '@/shared/ui/page';
import { Button, Field, TextAreaField } from '@/shared/ui/primitives';
import { toast } from '@/shared/ui/toasts';
import { createAgentTask, getAgentCommand, getAgentTask, maxAgentCommandLength, submitAgentCommand } from './agent-command-api';
import { agentCommand, agentRole, agentState } from './agent-constants';
import { validCodingContext } from './coding-command-properties';
import { AgentStageAttachments } from './agent-stage-attachments';
import { hasUnansweredQuestions } from './agent-stage-review';

import { useCodingRepositories } from './coding-repository-api';
import { CodingRepositorySelect } from './coding-repository-select';

function validId(id: string) {
  return /^[1-9][0-9]{0,18}$/.test(id) && BigInt(id) <= 9223372036854775807n;
}

export function AgentTaskEntry({ taskId, analysisRunId, analysisResultId, updatePlan, updateAnalysis, previousAnalysisRunId,
  revisionRunId, revisionReviewId, canSubmit, onSaved, onStarted, onClose }: {
  taskId: string;
  analysisRunId: string | null;
  analysisResultId: string | null;
  updatePlan: boolean;
  updateAnalysis: boolean;
  previousAnalysisRunId?: string | null;
  revisionRunId?: string | null;
  revisionReviewId?: string | null;
  canSubmit: boolean;
  onSaved: (taskId: string) => void;
  onStarted: (runId: string) => void;
  onClose: () => void;
}) {
  const { http } = useSession();
  const { t } = useGlobalization();
  const [draft, setDraft] = useState({ originalRequest: '', productKeyName: '', productVersion: '' });
  const [failure, setFailure] = useState<unknown>();
  const [planChanges, setPlanChanges] = useState('');
  const [pending, setPending] = useState(false);
  const [started, setStarted] = useState(false);
  const [selectedVersions, setSelectedVersions] = useState<DocumentVersionPin[]>();
  const saving = useRef(false);
  const requestKey = useRef<string | undefined>(undefined);
  const validTaskId = validId(taskId);
  const repositories = useCodingRepositories(true, canSubmit && !taskId);
  const planning = analysisRunId !== null || analysisResultId !== null;
  const actionLabel = t(planning ? 'Agent.Task.DesignSolution' : 'Agent.Task.StartAnalysis');
  const loadPrevious = useCallback((signal: AbortSignal) => previousAnalysisRunId && validId(previousAnalysisRunId)
    ? getAgentCommand(http, previousAnalysisRunId, signal)
    : Promise.resolve(undefined), [http, previousAnalysisRunId]);
  const previousResult = useResource(loadPrevious);
  const previous = previousResult.state === 'ready' && previousResult.data?.agentTaskId === taskId &&
    previousResult.data?.run.agentDefinitionKey === agentRole.analyst ? previousResult.data : undefined;
  const previousPins = previous?.documentVersions ?? [];
  const updating = planning ? updatePlan : updateAnalysis;
  const planInstructions = t('Agent.Task.PlanInstructions');
  const changeHeading = '\n\n' + t('Agent.Task.PlanChanges') + '\n';
  const loadAnalysis = useCallback((signal: AbortSignal) => analysisRunId && validId(analysisRunId) && analysisResultId
    ? getAgentCommand(http, analysisRunId, signal)
    : Promise.resolve(undefined), [analysisResultId, analysisRunId, http]);
  const analysisResult = useResource(loadAnalysis);
  const analysis = analysisResult.state === 'ready' ? analysisResult.data : undefined;
  const loadRevision = useCallback((signal: AbortSignal) => revisionRunId && validId(revisionRunId)
    ? getAgentCommand(http, revisionRunId, signal) : Promise.resolve(undefined), [http, revisionRunId]);
  const revision = useResource(loadRevision);
  const revisionSource = revision.state === 'ready' ? revision.data : undefined;
  const validRevision = !revisionReviewId || (revisionSource?.agentTaskId === taskId &&
    revisionSource.stageReview?.reviewId === revisionReviewId &&
    revisionSource.run.agentDefinitionKey === (planning ? agentRole.architect : agentRole.analyst));
  const inheritedPins = revisionSource ? revisionSource.documentVersions ?? []
    : planning ? analysis?.documentVersions ?? [] : previousPins;
  const pins = selectedVersions ?? inheritedPins;
  const analysisPending = planning && analysis?.taskStages?.some(stage =>
    stage.agentDefinitionKey === agentRole.analyst && stage.hasPendingRun);
  const validAnalysis = analysis?.agentTaskId === taskId && analysis.resultId === analysisResultId &&
    analysis.run.state === agentState.completed && analysis.latestAnalysis?.runId === analysisRunId &&
    analysis.latestAnalysis?.resultId === analysisResultId &&
    analysis.stageReview?.approved === true && !hasUnansweredQuestions(analysis.stageReview) &&
    analysis.run.agentDefinitionKey === agentRole.analyst && !!analysis.run.taskId;
  const load = useCallback((signal: AbortSignal) => validTaskId
    ? getAgentTask(http, taskId, signal)
    : Promise.resolve(undefined), [http, taskId, validTaskId]);
  const result = useResource(load);
  const task = result.state === 'ready' ? result.data : undefined;
  const canSave = canSubmit && !pending && draft.originalRequest.trim().length > 0 &&
    draft.originalRequest.length <= maxAgentCommandLength && validCodingContext({ ...draft, taskId: '' }) &&
    repositories.state === 'ready' && repositories.data.some(repository => repository.productKeyName === draft.productKeyName);

  async function create() {
    if (!canSave || saving.current) return;
    saving.current = true;
    setPending(true);
    setFailure(undefined);
    try {
      const saved = await createAgentTask(http, draft);
      onSaved(saved.agentTaskId);
    } catch (error) {
      setFailure(error);
    } finally {
      saving.current = false;
      setPending(false);
    }
  }

  async function startStage() {
    if (!task || !canSubmit || started || saving.current || analysisPending || !validRevision || (planning && !validAnalysis)) return;
    saving.current = true;
    setPending(true);
    setFailure(undefined);
    const key = requestKey.current ?? crypto.randomUUID();
    requestKey.current = key;
    try {
      const run = await submitAgentCommand(http, key, {
        type: agentCommand.coding, agent: planning ? agentRole.architect : agentRole.analyst,
        instructions: planning ? planInstructions + (updatePlan && planChanges.trim() ? changeHeading + planChanges.trim() : '') : task.originalRequest,
        context: {
          agentTaskId: task.agentTaskId, productKeyName: task.productKeyName, productVersion: task.productVersion,
          taskId: planning ? analysis?.run.taskId ?? '' : '',
          predecessorApprovalId: planning ? analysis?.stageReview?.reviewId : undefined,
          predecessorRunId: planning ? analysisRunId ?? undefined : undefined,
          predecessorResultId: planning ? analysisResultId ?? undefined : undefined,
          documentVersions: selectedVersions ?? (revisionReviewId || (!planning && pins.length) ? pins : undefined),
          revisionReviewId: revisionReviewId ?? undefined,
        },
      });
      setStarted(true);
      toast.success(t('Agent.Command.Submitted'));
      onStarted(run.runId);
    } catch (error) {
      setFailure(error);
    } finally {
      saving.current = false;
      setPending(false);
    }
  }

  return <PageGroup title={t(taskId ? 'Agent.Command.Task' : 'Agent.Task.New')}>
    {taskId ? <>
      {!validTaskId && <StatusPanel kind="error" />}
      {validTaskId && result.state === 'loading' && <StatusPanel kind="loading" />}
      {result.state === 'error' && <StatusPanel kind="error" error={result.error} />}
      {task && <>
        <DefinitionList items={[
          [t('Agent.Command.Task'), task.agentTaskId],
          [t('Agent.Command.Product'), task.productKeyName],
          [t('Agent.Command.Version'), task.productVersion],
          [t('Agent.Task.OriginalRequest'), <span className="whitespace-pre-wrap break-words">{task.originalRequest}</span>],
        ]} />
        {previousResult.state === 'error' && <StatusPanel kind="error" error={previousResult.error} />}
        {previousAnalysisRunId && previousResult.state === 'ready' && !previous && <StatusPanel kind="missing" />}
        {revision.state === 'error' && <StatusPanel kind="error" error={revision.error} retry={revision.refresh} />}
        {revisionReviewId && revision.state === 'ready' && !validRevision && <StatusPanel kind="missing" />}
        {revisionReviewId && validRevision && revisionSource?.stageReview && <PageGroup title={t('Agent.StageReview.Feedback')}>
          <p>{t('Agent.StageReview.Revising', { runId: revisionRunId ?? '' })}</p>
          {revisionSource.stageReview.feedback && <p className="whitespace-pre-wrap break-words">{revisionSource.stageReview.feedback}</p>}
          <DefinitionList items={revisionSource.stageReview.questions.flatMap<[string, string]>((question, index) => {
            const answer = revisionSource.stageReview?.answers[index];
            return answer ? [[question.question, answer]] : [];
          })} />
        </PageGroup>}
        <AgentStageAttachments taskId={taskId} pins={pins} inherited={inheritedPins} canEdit={canSubmit && !pending && !started &&
          (!planning || validAnalysis) && validRevision && (!previousAnalysisRunId || !!previous)}
          onChange={next => { setSelectedVersions(next); requestKey.current = undefined; }} />
        {selectedVersions !== undefined && <p role="status">{t('Agent.StageReview.AttachmentChanges')}</p>}
        {planning && analysisResult.state === 'loading' && <StatusPanel kind="loading" />}
        {planning && analysisResult.state === 'error' && <StatusPanel kind="error" error={analysisResult.error} />}
        {planning && analysisResult.state === 'ready' && !validAnalysis && <StatusPanel kind="missing" />}
        {analysisPending && <div role="status" className="flex flex-wrap items-center gap-2 text-sm">
          {t('Agent.Task.WaitForStage', { stage: t('Agent.Task.Stage.Analysis') })}
          <Button onClick={analysisResult.refresh}>{t('Refresh', undefined, 'Core')}</Button>
        </div>}
        {planning && validAnalysis && <PageGroup title={t('Agent.Task.Stage.Architecture')}>
          <DefinitionList items={[
            [t('Agent.Command.Predecessor'), analysisRunId],
            [t('Agent.Command.SourceResult'), analysisResultId],
          ]} />
          {updatePlan && <TextAreaField label={t('Agent.Task.PlanChanges')} value={planChanges} rows={3}
            maxLength={maxAgentCommandLength - planInstructions.length - changeHeading.length} readOnly={pending || started}
            onChange={value => { setPlanChanges(value); setFailure(undefined); requestKey.current = undefined; }} />}
          <div className="max-h-80 overflow-auto whitespace-pre-wrap break-words">{analysis?.answer}</div>
        </PageGroup>}
        {failure != null && <StatusPanel kind="error" error={failure} />}
        <Button type="button" variant="primary" disabled={!canSubmit || pending || started || !!analysisPending || !validRevision ||
          (planning && !validAnalysis) || (!!previousAnalysisRunId && !previous)}
          onClick={() => void startStage()}>
          {revisionReviewId ? t('Agent.StageReview.SubmitRevision') : updating ? t('Agent.Task.UpdateAction', { action: actionLabel }) : actionLabel}
        </Button>
      </>}
    </> : <form className="grid gap-3" onSubmit={event => { event.preventDefault(); void create(); }}>
      <div className="grid gap-3 sm:grid-cols-2">
        <CodingRepositorySelect repositories={repositories} value={draft.productKeyName} disabled={pending || !canSubmit}
          onChange={productKeyName => setDraft({ ...draft, productKeyName })} />
        <Field label={t('Agent.Command.Version')} value={draft.productVersion} maxLength={50} readOnly={pending}
          onChange={productVersion => setDraft({ ...draft, productVersion })} />
      </div>
      <TextAreaField label={t('Agent.Task.OriginalRequest')} value={draft.originalRequest} rows={6}
        maxLength={maxAgentCommandLength} readOnly={pending}
        onChange={originalRequest => setDraft({ ...draft, originalRequest })} />
      {failure != null && <>
        <StatusPanel kind="error" error={failure} />
        <p className="text-sm">{t('Agent.Task.CreateUnknown')}</p>
      </>}
      <Button className="justify-self-start" type="submit" variant="primary" disabled={!canSave}>
        {t('Agent.Task.Create')}
      </Button>
    </form>}
    <Button type="button" disabled={pending} onClick={onClose}>{t('Close', undefined, 'Core')}</Button>
  </PageGroup>;
}
