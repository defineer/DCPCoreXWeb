import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { DeploymentResult, RunStatus, deploymentReason } from './deployment-result';
import { useSession } from '@/app/session';
import { useWorkspace } from '@/app/workspace';
import { formIsDirty } from '@/shared/forms';
import { useGlobalization } from '@/shared/globalization';
import { ApiFailure, withQuery } from '@/shared/http';
import type { LiveStatus } from '@/shared/live-updates';
import { useResource } from '@/shared/resource';
import { DataTable, type Column } from '@/shared/ui/data-table';
import { useDialogManager } from '@/shared/ui/dialog-manager';
import { DefinitionList, Page, PageGroup, StatusPanel } from '@/shared/ui/page';
import { Button, SelectField, TextAreaField, WorkspaceIcon } from '@/shared/ui/primitives';
import { Toolbar } from '@/shared/ui/toolbar';
import { toast } from '@/shared/ui/toasts';
import { activeAgentStates, agentRunPageSize, createRunHistoryLoader, listAgentCommands, maxAgentCommandLength,
  stopAgentCommand, submitAgentCommand, type AgentCommandDetail, type AgentRun, type AgentRunHistory, type CommandDraft } from './agent-command-api';
import { agentCommand, agentRole, agentState, agentReason, codingProgressEvent } from './agent-constants';
import { agentActions, agentPages } from './agent-permissions';
import { CodexActivity, progressLabel } from './codex-activity';
import { AgentTaskEntry } from './agent-task-entry';
import { AgentTaskOverview } from './agent-task-overview';
import { AgentTaskPicker } from './agent-task-picker';
import { AgentTaskStages, agentStageIndex, prerequisiteLabel } from './agent-task-stages';
import { useAgentDetailResource } from './use-agent-detail-resource';
import { useCodingRepositories } from './coding-repository-api';
import { CodingChanges } from './coding-changes';
import { CodingCommandProperties, validCodingContext } from './coding-command-properties';

const executionListPath = '/agentexecutionlist';
const executionPath = (runId: string) => withQuery('/agentexecutiondetail', { runId });

function useAgentPageAccess(page: string) {
  const { state } = useSession();
  const { canPage } = useWorkspace();
  return state.stage === 'authenticated' && state.session.customerId === 0 && canPage(page);
}

const stateEvents: readonly string[] = [agentState.waitingForExecutor, agentState.running, agentState.cancelPending,
  agentState.canceled, agentState.failed, agentState.completed, agentState.unknown];
const emptyCommand: CommandDraft = { type: agentCommand.text, instructions: '' };
const specialists = [agentRole.analyst, agentRole.architect, agentRole.developer, agentRole.tester];

function AgentCommandCommonProperties({ draft, disabled, onChange }: {
  draft: CommandDraft; disabled: boolean; onChange: (value: CommandDraft) => void;
}) {
  const { t, number } = useGlobalization();
  const coding = draft.type === agentCommand.coding;
  const agents = coding ? specialists : [agentRole.general];

  function changeType(type: string) {
    onChange(type === agentCommand.coding
      ? {
        type, instructions: draft.instructions, agent: agentRole.analyst,
        context: { productKeyName: '', productVersion: '' },
      }
      : { type: agentCommand.text, instructions: draft.instructions });
  }

  function changeAgent(agent: string) {
    if (draft.type !== agentCommand.coding) return;
    onChange({
      ...draft, agent,
      context: { ...draft.context, agentTaskId: undefined, predecessorReviewId: undefined, baseRevision: undefined, predecessorRunId: undefined, predecessorResultId: undefined },
    });
  }

  return <PageGroup title={t('Agent.Command.Common')}>
    <div className="grid min-w-0 gap-3 sm:grid-cols-2">
      <SelectField label={t('Agent.Command.Type')} value={draft.type} disabled={disabled}
        options={[agentCommand.text, agentCommand.coding].map(value => ({ value, label: t('Agent.Command.' + value) }))}
        onChange={changeType} />
      <SelectField label={t('Agent.Command.Agent')} value={coding ? draft.agent : agentRole.general}
        disabled={disabled || !coding} options={agents.map(value => ({ value, label: t('Agent.Command.' + value) }))}
        onChange={changeAgent} />
    </div>
    <TextAreaField label={t('Agent.Command.Instructions')} value={draft.instructions} rows={6} readOnly={disabled}
      maxLength={maxAgentCommandLength} onChange={instructions => onChange({ ...draft, instructions })} />
    <p className="text-right text-sm tabular-nums text-muted-foreground">
      {number.format(draft.instructions.length)} / {number.format(maxAgentCommandLength)}
    </p>
  </PageGroup>;
}

export function AgentCommand() {
  const { http } = useSession();
  const { canAction, canPage } = useWorkspace();
  const { t } = useGlobalization();
  const navigate = useNavigate();
  const confirm = useDialogManager();
  const allowed = useAgentPageAccess(agentPages.command);
  const [taskParams, setTaskParams] = useSearchParams();
  const taskId = taskParams.get('agentTaskId');
  const taskOverview = taskParams.get('overview') === '1';
  const [taskPickerOpen, setTaskPickerOpen] = useState(false);
  const analysisRunId = taskParams.get('analysisRunId');
  const analysisResultId = taskParams.get('analysisResultId');
  const canCreateTask = allowed && canAction(agentPages.command, agentActions.submit);
  const [draft, setDraft] = useState<CommandDraft>(emptyCommand);
  const { instructions } = draft;
  const repositories = useCodingRepositories(true, canCreateTask && taskId === null && draft.type === agentCommand.coding);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<unknown>();
  const requestKey = useRef<string | undefined>(undefined);
  const sending = useRef(false);
  const canSubmit = allowed && canAction(agentPages.command, agentActions.submit) && !pending &&
    instructions.trim().length > 0 && instructions.length <= maxAgentCommandLength &&
    (draft.type !== agentCommand.coding || (validCodingContext(draft.context) && repositories.state === 'ready' &&
      repositories.data.some(repository => repository.productKeyName === draft.context.productKeyName)));

  function edit(value: CommandDraft) {
    setDraft(value);
    setFailure(undefined);
    requestKey.current = undefined;
  }

  async function submit() {
    if (!canSubmit || sending.current) return;
    sending.current = true;
    setPending(true);
    setFailure(undefined);
    const key = requestKey.current ?? crypto.randomUUID();
    requestKey.current = key;
    try {
      const run = await submitAgentCommand(http, key, draft);
      requestKey.current = undefined;
      setDraft(emptyCommand);
      toast.success(t('Agent.Command.Submitted'));
      if (canPage(agentPages.detail)) navigate(executionPath(run.runId));
    } catch (error) {
      setFailure(error);
    } finally {
      sending.current = false;
      setPending(false);
    }
  }

  async function close() {
    if (sending.current) return;
    if (formIsDirty(emptyCommand, draft) && !await confirm({
      message: t('Common.Unsaved'), accept: t('Common.Discard'), reject: t('Common.Continue'),
    })) return;
    navigate('/index');
  }

  return <Page id="AgentCommand" title={t('Agent.Command.Title')}>
    {!allowed ? <StatusPanel kind="denied" /> : <>
      <Toolbar operation="AgentCommand" actions={[
        { key: 'new-task', label: t('Agent.Task.New'), icon: <WorkspaceIcon name="add" />,
          allowed: canCreateTask, run: () => setTaskParams({ agentTaskId: '' }) },
        { key: 'task-overview', label: t('Agent.Task.Overview'), icon: <WorkspaceIcon name="view" />,
          allowed: !!taskId && !taskOverview, run: () => { if (taskId) setTaskParams({ agentTaskId: taskId, overview: '1' }); } },
        { key: 'select-task', label: t('Agent.Task.Select'), icon: <WorkspaceIcon name="search" />,
          enabled: !pending, run: () => setTaskPickerOpen(true) },
        { key: 'executions', label: t('Agent.Execution.Title'), icon: <WorkspaceIcon name="search" />,
          allowed: canPage(agentPages.list), run: () => navigate(executionListPath) },
        { key: 'close', label: t('Close', undefined, 'Core'), icon: <WorkspaceIcon name="back" />,
          allowed: taskId === null, enabled: !pending, run: close },
      ]} />
      {taskPickerOpen && <AgentTaskPicker onClose={() => setTaskPickerOpen(false)}
        onSelect={agentTaskId => {
          setTaskPickerOpen(false);
          setTaskParams({ agentTaskId, overview: '1' });
        }} />}
      {taskId && taskOverview ? <AgentTaskOverview key={taskId} taskId={taskId} canSubmit={canCreateTask}
        onStart={() => setTaskParams({ agentTaskId: taskId })} onClose={() => setTaskParams({})} />
        : taskId !== null ? <AgentTaskEntry key={taskParams.toString()} taskId={taskId} canSubmit={canCreateTask}
        analysisRunId={analysisRunId} analysisResultId={analysisResultId} updatePlan={taskParams.get('planUpdate') === '1'}
        updateAnalysis={taskParams.get('analysisUpdate') === '1'} previousAnalysisRunId={taskParams.get('previousAnalysisRunId')}
        revisionRunId={taskParams.get('revisionRunId')} revisionReviewId={taskParams.get('revisionReviewId')}
        onSaved={agentTaskId => setTaskParams({ agentTaskId }, { replace: true })}
        onClose={() => setTaskParams({})}
        onStarted={runId => {
          if (canPage(agentPages.detail)) navigate(executionPath(runId));
        }} /> : <form className="grid min-w-0 gap-3" onSubmit={event => { event.preventDefault(); void submit(); }}>
        <AgentCommandCommonProperties draft={draft} disabled={pending} onChange={edit} />
        {draft.type === agentCommand.coding && <CodingCommandProperties agent={draft.agent} context={draft.context}
          repositories={repositories}
          disabled={pending} onChange={context => edit({ ...draft, context })} />}
        <div className="grid min-w-0 gap-3">
          {failure != null && <div className="grid gap-2">
            <StatusPanel kind="error" error={failure} />
            <p className="text-sm">{t(draft.type === agentCommand.coding ? 'Agent.Command.RetryCoding' : 'Agent.Command.Retry')}</p>
          </div>}
          <Button className="justify-self-start" type="submit" variant="primary" disabled={!canSubmit}>
            {t('Agent.Command.Submit')}
          </Button>
        </div>
      </form>}
    </>}
  </Page>;
}

function duration(run: AgentRun) {
  if (!run.startedAtUtc ||
    (!run.completedAtUtc && !activeAgentStates.has(run.state) && run.state !== agentState.cancelPending)) return '—';
  const elapsed = (run.completedAtUtc ? Date.parse(run.completedAtUtc) : Date.now()) - Date.parse(run.startedAtUtc);
  if (!Number.isFinite(elapsed) || elapsed < 0) return '—';
  const seconds = Math.floor(elapsed / 1000);
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(value => String(value).padStart(2, '0')).join(':');
}

function useCommandLabels() {
  const { t } = useGlobalization();
  return (key?: string | null) => key && [...specialists, agentRole.deployer, agentRole.general, 'ConfiguredAICommand',
    agentCommand.coding, agentCommand.text].includes(key) ? t('Agent.Command.' + key) : key ?? '—';
}

export function AgentExecutionList() {
  const { http } = useSession();
  const { canPage } = useWorkspace();
  const { t, date, number } = useGlobalization();
  const navigate = useNavigate();
  const allowed = useAgentPageAccess(agentPages.list);
  const [cursors, setCursors] = useState<string[]>([]);
  const cursor = cursors.at(-1);
  const load = useCallback((signal: AbortSignal) => allowed ? listAgentCommands(http, cursor, signal) : Promise.resolve([]),
    [allowed, http, cursor]);
  const result = useResource(load);
  const rows = result.state === 'ready' ? result.data : [];
  const label = useCommandLabels();
  const columns: Column<AgentRun>[] = [
    { key: 'id', title: t('Agent.Execution.Run'), render: run => run.runId },
    { key: 'state', title: t('Status', undefined, 'Core'), render: run => <RunStatus run={run} /> },
    { key: 'type', title: t('Agent.Command.Type'), render: run => label(run.agentTaskType) },
    { key: 'agent', title: t('Agent.Command.Agent'), render: run => label(run.agentDefinitionKey) },
    { key: 'product', title: t('Agent.Command.Product'), render: run => run.productKeyName ?? '—' },
    { key: 'version', title: t('Agent.Command.Version'), render: run => run.productVersion ?? '—' },
    { key: 'task', title: t('Agent.Command.Task'), render: run => run.agentTaskId ?? '—' },
    { key: 'duration', title: t('Agent.Command.Duration'), render: duration },
    { key: 'inputTokens', title: t('Agent.Command.InputTokens'), numeric: true,
      render: run => run.inputTokens == null ? '—' : number.format(BigInt(run.inputTokens)) },
    { key: 'outputTokens', title: t('Agent.Command.OutputTokens'), numeric: true,
      render: run => run.outputTokens == null ? '—' : number.format(BigInt(run.outputTokens)) },
    { key: 'accepted', title: t('Agent.Execution.Accepted'), render: run => date(run.acceptedAtUtc) },
    { key: 'started', title: t('Agent.Execution.Started'), render: run => date(run.startedAtUtc) },
    { key: 'completed', title: t('Agent.Execution.Completed'), render: run => date(run.completedAtUtc) },
  ];
  const viewLabel = t('Agent.Execution.Open');
  if (canPage(agentPages.detail)) columns.push({
    key: 'view', title: '', width: '3.25rem', render: run =>
      <Button className="size-9 px-0" aria-label={viewLabel} title={viewLabel}
        onClick={() => navigate(executionPath(run.runId))}>
        <WorkspaceIcon name="view" />
      </Button>,
  });

  return <Page id="AgentExecutionList" title={t('Agent.Execution.Title')}>
    {!allowed ? <StatusPanel kind="denied" /> : <>
      <Toolbar operation="AgentExecutionList" actions={[
        { key: 'refresh', label: t('Refresh', undefined, 'Core'), icon: <WorkspaceIcon name="refresh" />, run: result.refresh },
        { key: 'close', label: t('Close', undefined, 'Core'), icon: <WorkspaceIcon name="back" />, run: () => navigate('/index') },
      ]} />
      <PageGroup title={t('Agent.Execution.Title')}>
        {result.state === 'loading' ? <StatusPanel kind="loading" />
          : result.state === 'error' ? <StatusPanel kind="error" error={result.error} retry={result.refresh} />
          : <DataTable label={t('Agent.Execution.Title')} rows={rows} columns={columns} rowId={run => run.runId} resizable />}
        <div className="flex flex-wrap gap-2">
          <Button disabled={cursors.length === 0} onClick={() => setCursors(values => values.slice(0, -1))}>
            {t('Agent.Execution.Previous')}
          </Button>
          <Button disabled={rows.length < agentRunPageSize}
            onClick={() => { const last = rows.at(-1); if (last) setCursors(values => [...values, last.runId]); }}>
            {t('Agent.Execution.Next')}
          </Button>
        </div>
      </PageGroup>
    </>}
  </Page>;
}

export function AgentExecutionDetail() {
  const { http, live } = useSession();
  const { canAction, canPage } = useWorkspace();
  const { t, date, number } = useGlobalization();
  const navigate = useNavigate();
  const allowed = useAgentPageAccess(agentPages.detail);
  const [query] = useSearchParams();
  const id = query.get('runId') ?? '';
  const validId = /^[1-9][0-9]{0,18}$/.test(id) && BigInt(id) <= 9223372036854775807n;
  const load = useMemo(() => allowed && validId ? createRunHistoryLoader(http, id)
    : async () => undefined, [allowed, validId, http, id]);
  const result = useAgentDetailResource(load);
  const source = result.detail;
  const data = source?.run.runId === id ? source : undefined;
  const run = data?.run;
  const [stopping, setStopping] = useState(false);
  const [failure, setFailure] = useState<unknown>();
  const stopInProgress = useRef(false);
  const canStop = !result.recovering && run != null && run.codingStage !== 'Merge' && activeAgentStates.has(run.state) &&
    canAction(agentPages.detail, agentActions.stop) && !stopping;
  const inProgress = !!run && (activeAgentStates.has(run.state) || run.state === agentState.cancelPending);
  const refresh = result.refresh;

  const [subscription, setSubscription] = useState<{ id: string; status: LiveStatus }>();
  const status = subscription?.id === id ? subscription.status : 'Connecting';
  const [pendingHint, setPendingHint] = useState<string>();
  const readAttempts = useRef(0);
  const readError = result.state === 'error' ? result.error : undefined;
  const denied = readError instanceof ApiFailure && [401, 403, 404].includes(readError.status);
  useEffect(() => {
    readAttempts.current = 0;
  }, [id, live]);
  useEffect(() => {
    if (result.state === 'ready') readAttempts.current = 0;
    if (result.state !== 'error' || denied || !allowed || !validId) return;
    const delay = [1000, 3000, 10000][readAttempts.current];
    if (delay === undefined) return;
    const timer = window.setTimeout(() => {
      readAttempts.current++;
      refresh();
    }, delay);
    return () => window.clearTimeout(timer);
  }, [result.state, denied, allowed, validId, id, refresh]);

  useEffect(() => {
    if (!allowed || !validId || !live || denied) return;
    return live.subscribe({ method: 'WatchRun', id }, (status, reload) => {
      setSubscription({ id, status });
      if (reload) setPendingHint(id);
    });
  }, [allowed, validId, id, live, denied]);

  // Coalesce bursts without aborting an in-flight catch-up or discarding its last cursor.
  useEffect(() => {
    if (pendingHint !== id || denied || result.state === 'loading' || !allowed || !validId) return;
    const timer = window.setTimeout(() => {
      setPendingHint(undefined);
      refresh();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [pendingHint, id, denied, result.state, allowed, validId, refresh]);

  const refreshTask = !!data?.agentTaskId;
  useEffect(() => {
    if (result.state !== 'ready' || status === 'Connected' || (!inProgress && !refreshTask)) return;
    const tick = window.setTimeout(refresh, inProgress ? 5000 : 15000);
    return () => window.clearTimeout(tick);
  }, [result.state, status, inProgress, refresh, refreshTask]);

  async function stop() {
    if (!run || !canStop || stopInProgress.current) return;
    stopInProgress.current = true;
    setStopping(true);
    setFailure(undefined);
    try {
      await stopAgentCommand(http, run);
      toast.success(t('Agent.Execution.StopRequested'));
    } catch (error) {
      setFailure(error);
    } finally {
      refresh();
      stopInProgress.current = false;
      setStopping(false);
    }
  }

  const label = useCommandLabels();
  function reasonLabel(reason?: string | null) {
    if (reason === agentState.skipped) return t('Agent.Execution.State.Skipped');
    const deployment = deploymentReason(reason);
    if (deployment) return t('Agent.Deploy.' + deployment);
    return reason && ['ExecutorCapacityUnavailable', agentReason.defaultExecutorInvalid, 'ExecutorAvailable',
      'ExecutorReplacedBeforeStart', 'AssignmentQueueExpired', 'AssignmentExpiredBeforeStart',
      agentReason.rejectedBeforeStart, 'AdmissionExpired'].includes(reason) ? t('Agent.Reason.' + reason) : reason ?? '—';
  }
  function eventLabel(item: AgentRunHistory) {
    const event = item.eventType;
    if (item.reasonCode === agentReason.rejectedBeforeStart) return reasonLabel(item.reasonCode);
    if (event === 'ExecutionSettled') {
      if (item.reasonCode === 'ExecutionUnconfirmed') return t('Agent.Event.SettledUnconfirmed');
      if (item.reasonCode === 'CanceledBeforeStart') return t('Agent.Execution.State.Canceled');
    }
    if (event === codingProgressEvent && item.reasonCode &&
      ['ContinuingPreviousWork', 'RevertingPreviousChanges', 'NothingToRevert'].includes(item.reasonCode))
      return t('Agent.Event.' + item.reasonCode);
    if (event === 'PreviousChangesReverted') return t('Agent.Event.PreviousChangesReverted');
    if (event === agentState.skipped || stateEvents.includes(event))
      return t('Agent.Execution.State.' + event);
    return [agentState.accepted, 'ReturnedToTaskQueue', agentState.dispatchPending, agentState.workerAccepted,
      'FinalizingResult', 'ResultAcknowledged',
      'RevisionSubmitted', 'ResultApproved', 'ResultRejected', 'RevisionRequested', 'DeploymentResolved',
      'MergeStarted', 'Merged', 'MergeFailed', 'PushStarted', 'Pushed', 'PushFailed',
      'DeploymentStarted', 'DeploymentSucceeded', 'DeploymentFailed', 'DeploymentUnconfirmed',
      'ApprovalInvalidated', 'DownstreamResultOutdated',
      'CanceledBeforeDispatch', codingProgressEvent, 'QueueReceived', 'QueuePublicationPending'].includes(event)
      ? t('Agent.Event.' + event) : event;
  }
  const columns: Column<AgentRunHistory>[] = [
    { key: 'event', title: t('Agent.Execution.Event'), render: eventLabel },
    { key: 'time', title: t('Agent.Execution.Time'), render: item => date(item.occurredAtUtc) },
    { key: 'revision', title: t('Agent.Execution.Revision'), render: item => item.stateRevision },
    { key: 'reason', title: t('Agent.Execution.Reason'), render: item =>
      item.eventType === codingProgressEvent
        ? prerequisiteLabel(item.reasonCode, t) ?? progressLabel(item.reasonCode, t)
        : reasonLabel(item.reasonCode) },
  ];
  const linkedTaskId = run?.codingStage ? data?.agentTaskId : null;
  const staged = agentStageIndex(run?.codingStage) >= 0;

  function runMetadata(detail: AgentCommandDetail) {
    const item = detail.run;
    return <>
      <DefinitionList items={[
        [t('Agent.Execution.Run'), item.runId],
        [t('Status', undefined, 'Core'), t('Agent.Execution.State.' + item.state)],
        [t('Agent.Command.Type'), label(item.agentTaskType)],
        [t('Agent.Command.Agent'), label(item.agentDefinitionKey)],
        [t('Agent.Command.Duration'), duration(item)],
        [t('Agent.Command.InputTokens'), item.inputTokens == null ? '—' : number.format(BigInt(item.inputTokens))],
        [t('Agent.Command.OutputTokens'), item.outputTokens == null ? '—' : number.format(BigInt(item.outputTokens))],
        [t('Agent.Execution.Reason'), reasonLabel(item.outcomeCode)],
        [t('Agent.Execution.Accepted'), date(item.acceptedAtUtc)],
        [t('Agent.Execution.Started'), date(item.startedAtUtc)],
        [t('Agent.Execution.Completed'), date(item.completedAtUtc)],
      ]} />
      {item.agentTaskType === agentCommand.coding && <DefinitionList items={[
        [t('Agent.Command.Product'), item.productKeyName],
        [t('Agent.Command.Version'), item.productVersion],
        [t('Agent.Command.Task'), item.agentTaskId],
        [t('Agent.Command.Commit'), detail.resultRevision ?? detail.baseRevision],
        [t('Agent.Command.Predecessor'), detail.predecessorRunId],
        [t('Agent.Command.SourceResult'), detail.predecessorResultId],
        [t('Agent.Command.Result'), detail.resultId],
      ]} />}
    </>;
  }

  function runInstructions(detail: AgentCommandDetail) {
    return detail.instructions && <PageGroup title={t('Agent.Command.Instructions')}>
      <div className="max-h-64 overflow-auto whitespace-pre-wrap break-words text-sm">{detail.instructions}</div>
    </PageGroup>;
  }

  function runHistory(detail: AgentCommandDetail) {
    return <PageGroup title={t('Agent.Execution.History')}>
      <DataTable label={t('Agent.Execution.History')} rows={detail.history} columns={columns}
        rowId={event => event.eventId ?? [event.stateRevision, event.eventType, event.occurredAtUtc].join('/')} resizable />
    </PageGroup>;
  }

  const stopAction = canStop && <Button onClick={() => void stop()}>{t('Agent.Execution.Stop')}</Button>;

  return <Page id="AgentExecutionDetail" title={t('Agent.Execution.Detail')}>
    {!allowed ? <StatusPanel kind="denied" /> : <>
      <Toolbar operation="AgentExecutionDetail" actions={[
        { key: 'back', label: t('Agent.Execution.Title'), icon: <WorkspaceIcon name="back" />,
          allowed: canPage(agentPages.list), run: () => navigate(executionListPath) },
        { key: 'task', label: t('Agent.Task.Overview'), icon: <WorkspaceIcon name="view" />,
          allowed: !!linkedTaskId && canPage(agentPages.command), run: () => {
            if (linkedTaskId) navigate(withQuery('/agentcommand', { agentTaskId: linkedTaskId, overview: '1' }));
          } },
        { key: 'refresh', label: t('Refresh', undefined, 'Core'), icon: <WorkspaceIcon name="refresh" />, run: refresh },
        { key: 'close', label: t('Close', undefined, 'Core'), icon: <WorkspaceIcon name="back" />,
          enabled: !stopping, run: () => navigate('/index') },
      ]} />
      {validId && <div className="flex flex-wrap items-center gap-2 text-sm">
        <span role="status">{t('Agent.Live.' + (result.state === 'error' ? 'Disconnected' : status))}</span>
        {(status === 'Disconnected' || result.state === 'error') &&
          <Button onClick={() => { readAttempts.current = 0; live?.reconnect(); refresh(); }}>{t('Agent.Live.Reconnect')}</Button>}
      </div>}
      {validId && result.state === 'error' && <StatusPanel kind="error" error={result.error} retry={refresh} />}
      {!validId ? <StatusPanel kind="empty" />
        : !data || !run ? result.state !== 'error' && <StatusPanel kind="loading" /> : <>
          {linkedTaskId && staged ? <>
            <AgentTaskStages key={run.runId} current={data} taskId={linkedTaskId} currentActions={stopAction} refresh={refresh}
              canSubmit={canPage(agentPages.command) && canAction(agentPages.command, agentActions.submit)}
              recovering={result.recovering}
              renderDetails={detail => <div className="grid gap-3">
                {runMetadata(detail)}
                {runInstructions(detail)}
                {runHistory(detail)}
              </div>} />
            {failure != null && <StatusPanel kind="error" error={failure} />}
          </> : <PageGroup title={t('Agent.Execution.Detail')}>
            {runMetadata(data)}
            {stopAction}
            {failure != null && <StatusPanel kind="error" error={failure} />}
          </PageGroup>}
          {!result.recovering && run.state === agentState.completed && run.agentTaskType === agentCommand.coding &&
            run.codingStage === 'Development' &&
            <CodingChanges key={run.runId} run={run} refresh={refresh}
              developerRevision={data.resultRevision}
              outdated={data.outdated || data.taskStages?.some(stage => stage.hasPendingRun)} />}
          {run.codingStage === 'Merge' && <PageGroup title={t('Agent.Task.Stage.Merge')}>
            <DefinitionList items={[
              [t('Agent.Changes.Approval'), t('Agent.Changes.' + (data.stageReview?.decision ?? 'Pending'))],
              [t('Agent.Changes.Commit'), data.resultRevision ?? data.baseRevision],
            ]} />
            {runHistory(data)}
          </PageGroup>}
          {!linkedTaskId && run.codingStage !== 'Merge' && <>
            <CodexActivity detail={data} />
            {runInstructions(data)}
            <PageGroup title={t('Agent.Execution.Answer')}>
              {run.codingStage === 'Deployment' || run.codingStage === 'DeploymentPlanning' ? <DeploymentResult detail={data} /> : data.answer ? <div className="max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-md border border-border bg-muted p-3 text-sm">
                {data.answer}
              </div> : <p className="text-sm text-muted-foreground">
                {t(inProgress ? 'Agent.Execution.NoAnswer' : 'Agent.Execution.AnswerUnavailable')}
              </p>}
            </PageGroup>
            {runHistory(data)}
          </>}
        </>}
    </>}
  </Page>;
}

