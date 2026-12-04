import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useSession } from '@/app/session';
import { useWorkspace } from '@/app/workspace';
import { useGlobalization } from '@/shared/globalization';
import { withQuery } from '@/shared/http';
import { useResource } from '@/shared/resource';
import { DataTable, type Column } from '@/shared/ui/data-table';
import { DefinitionList, Page, PageGroup, StatusPanel } from '@/shared/ui/page';
import { Button, TextAreaField, WorkspaceIcon } from '@/shared/ui/primitives';
import { Toolbar } from '@/shared/ui/toolbar';
import { toast } from '@/shared/ui/toasts';
import { activeAgentStates, agentRunPageSize, getAgentCommand, listAgentCommands, maxAgentCommandLength,
  stopAgentCommand, submitAgentCommand, type AgentRun, type AgentRunHistory } from './agent-command-api';

const executionListPath = '/agentexecutionlist';
const executionPath = (runId: string) => withQuery('/agentexecutiondetail', { runId });

function useAgentPageAccess(page: string) {
  const { state } = useSession();
  const { canPage } = useWorkspace();
  return state.stage === 'authenticated' && state.session.customerId === 0 && canPage(page);
}

export function AgentCommand() {
  const { http } = useSession();
  const { canAction, canPage } = useWorkspace();
  const { t, number } = useGlobalization();
  const navigate = useNavigate();
  const allowed = useAgentPageAccess('WebAgentCommand');
  const [instructions, setInstructions] = useState('');
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<unknown>();
  const requestKey = useRef<string | undefined>(undefined);
  const sending = useRef(false);
  const canSubmit = allowed && canAction('WebAgentCommand', 'WebSubmitAgentCommand') && !pending &&
    instructions.trim().length > 0 && instructions.length <= maxAgentCommandLength;

  async function submit() {
    if (!canSubmit || sending.current) return;
    sending.current = true;
    setPending(true);
    setFailure(undefined);
    const key = requestKey.current ?? crypto.randomUUID();
    requestKey.current = key;
    try {
      const run = await submitAgentCommand(http, key, instructions);
      requestKey.current = undefined;
      setInstructions('');
      toast.success(t('Agent.Command.Submitted'));
      if (canPage('WebAgentExecutionDetail')) navigate(executionPath(run.runId));
    } catch (error) {
      setFailure(error);
    } finally {
      sending.current = false;
      setPending(false);
    }
  }

  return <Page id="AgentCommand" title={t('Agent.Command.Title')}>
    {!allowed ? <StatusPanel kind="denied" /> : <>
      <Toolbar operation="AgentCommand" actions={[
        { key: 'executions', label: t('Agent.Execution.Title'), icon: <WorkspaceIcon name="search" />,
          allowed: canPage('WebAgentExecutionList'), run: () => navigate(executionListPath) },
      ]} />
      <PageGroup title={t('Agent.Command.Instructions')}>
        <form className="grid min-w-0 max-w-3xl gap-3" onSubmit={event => { event.preventDefault(); void submit(); }}>
          <TextAreaField label={t('Agent.Command.Instructions')} value={instructions} rows={8} readOnly={pending}
            maxLength={maxAgentCommandLength} onChange={value => {
              setInstructions(value);
              setFailure(undefined);
              requestKey.current = undefined;
            }} />
          <p className="text-right text-sm tabular-nums text-muted-foreground">
            {number.format(instructions.length)} / {number.format(maxAgentCommandLength)}
          </p>
          {failure != null && <div className="grid gap-2">
            <StatusPanel kind="error" error={failure} />
            <p className="text-sm">{t('Agent.Command.Retry')}</p>
          </div>}
          <Button className="justify-self-start" type="submit" variant="primary" disabled={!canSubmit}>
            {t('Agent.Command.Submit')}
          </Button>
        </form>
      </PageGroup>
    </>}
  </Page>;
}

export function AgentExecutionList() {
  const { http } = useSession();
  const { canPage } = useWorkspace();
  const { t, date } = useGlobalization();
  const navigate = useNavigate();
  const allowed = useAgentPageAccess('WebAgentExecutionList');
  const [cursors, setCursors] = useState<string[]>([]);
  const cursor = cursors.at(-1);
  const load = useCallback((signal: AbortSignal) => allowed ? listAgentCommands(http, cursor, signal) : Promise.resolve([]),
    [allowed, http, cursor]);
  const result = useResource(load);
  const rows = result.state === 'ready' ? result.data : [];
  const columns: Column<AgentRun>[] = [
    { key: 'id', title: t('Agent.Execution.Run'), render: run => run.runId },
    { key: 'state', title: t('Status', undefined, 'Core'), render: run => t('Agent.Execution.State.' + run.state) },
    { key: 'accepted', title: t('Agent.Execution.Accepted'), render: run => date(run.acceptedAtUtc) },
    { key: 'started', title: t('Agent.Execution.Started'), render: run => date(run.startedAtUtc) },
    { key: 'completed', title: t('Agent.Execution.Completed'), render: run => date(run.completedAtUtc) },
  ];
  if (canPage('WebAgentExecutionDetail')) columns.push({
    key: 'view', title: t('Agent.Execution.Open'), render: run =>
      <Button onClick={() => navigate(executionPath(run.runId))}>{t('Agent.Execution.Open')}</Button>,
  });

  return <Page id="AgentExecutionList" title={t('Agent.Execution.Title')}>
    {!allowed ? <StatusPanel kind="denied" /> : <>
      <Toolbar operation="AgentExecutionList" actions={[
        { key: 'refresh', label: t('Refresh', undefined, 'Core'), icon: <WorkspaceIcon name="refresh" />, run: result.refresh },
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
  const { http } = useSession();
  const { canAction, canPage } = useWorkspace();
  const { t, date } = useGlobalization();
  const navigate = useNavigate();
  const allowed = useAgentPageAccess('WebAgentExecutionDetail');
  const [query] = useSearchParams();
  const id = query.get('runId') ?? '';
  const validId = /^[1-9][0-9]{0,18}$/.test(id) && BigInt(id) <= 9223372036854775807n;
  const load = useCallback((signal: AbortSignal) => allowed && validId ? getAgentCommand(http, id, signal) : Promise.resolve(undefined),
    [allowed, validId, http, id]);
  const result = useResource(load);
  const source = result.state === 'ready' ? result.data : result.state === 'loading' ? result.previousData : undefined;
  const data = source?.run.runId === id ? source : undefined;
  const run = data?.run;
  const [stopping, setStopping] = useState(false);
  const [failure, setFailure] = useState<unknown>();
  const stopInProgress = useRef(false);
  const canStop = run != null && activeAgentStates.has(run.state) &&
    canAction('WebAgentExecutionDetail', 'WebStopAgentCommand') && !stopping;
  const polling = !!run && (activeAgentStates.has(run.state) || run.state === 'CancelPending');
  const refresh = result.refresh;

  useEffect(() => {
    if (!polling) return;
    const tick = window.setInterval(refresh, 5000);
    return () => window.clearInterval(tick);
  }, [polling, refresh]);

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

  const columns: Column<AgentRunHistory>[] = [
    { key: 'event', title: t('Agent.Execution.Event'), render: item => item.eventType },
    { key: 'time', title: t('Agent.Execution.Time'), render: item => date(item.occurredAtUtc) },
    { key: 'revision', title: t('Agent.Execution.Revision'), render: item => item.stateRevision },
    { key: 'reason', title: t('Agent.Execution.Reason'), render: item => item.reasonCode ?? '—' },
  ];
  return <Page id="AgentExecutionDetail" title={t('Agent.Execution.Detail')}>
    {!allowed ? <StatusPanel kind="denied" /> : <>
      <Toolbar operation="AgentExecutionDetail" actions={[
        { key: 'back', label: t('Agent.Execution.Title'), icon: <WorkspaceIcon name="back" />,
          allowed: canPage('WebAgentExecutionList'), run: () => navigate(executionListPath) },
        { key: 'refresh', label: t('Refresh', undefined, 'Core'), icon: <WorkspaceIcon name="refresh" />, run: refresh },
      ]} />
      {!validId ? <StatusPanel kind="empty" />
        : result.state === 'error' ? <StatusPanel kind="error" error={result.error} retry={refresh} />
        : !data || !run ? <StatusPanel kind="loading" /> : <>
          <PageGroup title={t('Agent.Execution.Detail')}>
            <DefinitionList items={[
              [t('Agent.Execution.Run'), run.runId],
              [t('Status', undefined, 'Core'), t('Agent.Execution.State.' + run.state)],
              [t('Agent.Execution.Reason'), run.outcomeCode ?? '—'],
              [t('Agent.Execution.Accepted'), date(run.acceptedAtUtc)],
              [t('Agent.Execution.Started'), date(run.startedAtUtc)],
              [t('Agent.Execution.Completed'), date(run.completedAtUtc)],
            ]} />
            {canStop && <Button onClick={() => void stop()}>{t('Agent.Execution.Stop')}</Button>}
            {failure != null && <StatusPanel kind="error" error={failure} />}
          </PageGroup>
          <PageGroup title={t('Agent.Execution.Answer')}>
            {data.answer ? <div className="max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-md border border-border bg-muted p-3 text-sm">
              {data.answer}
            </div> : <p className="text-sm text-muted-foreground">
              {t(polling ? 'Agent.Execution.NoAnswer' : 'Agent.Execution.AnswerUnavailable')}
            </p>}
          </PageGroup>
          <PageGroup title={t('Agent.Execution.History')}>
            <DataTable label={t('Agent.Execution.History')} rows={data.history} columns={columns}
              rowId={event => [event.stateRevision, event.eventType, event.occurredAtUtc].join('/')} resizable />
          </PageGroup>
        </>}
    </>}
  </Page>;
}

