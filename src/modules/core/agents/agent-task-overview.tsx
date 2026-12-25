import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { useSession } from '@/app/session';
import { useWorkspace } from '@/app/workspace';
import { useGlobalization } from '@/shared/globalization';
import { withQuery } from '@/shared/http';
import { useResource } from '@/shared/resource';
import { DataTable } from '@/shared/ui/data-table';
import { DefinitionList, PageGroup, StatusPanel } from '@/shared/ui/page';
import { Button } from '@/shared/ui/primitives';
import { getAgentTaskOverview } from './agent-command-api';
import { agentRole } from './agent-constants';
import { agentPages } from './agent-permissions';

const stageNames = {
  [agentRole.analyst]: 'Analysis', [agentRole.architect]: 'Architecture', [agentRole.developer]: 'Development',
  [agentRole.tester]: 'Testing',
} as const;
const runPath = (runId: string) => withQuery('/agentexecutiondetail', { runId });

export function AgentTaskOverview({ taskId, canSubmit, onStart, onClose }: {
  taskId: string; canSubmit: boolean; onStart: () => void; onClose: () => void;
}) {
  const { http } = useSession();
  const { canPage } = useWorkspace();
  const { t, date } = useGlobalization();
  const [cursors, setCursors] = useState<string[]>([]);
  const cursor = cursors.at(-1);
  const load = useCallback((signal: AbortSignal) => getAgentTaskOverview(http, taskId, signal, cursor), [http, taskId, cursor]);
  const result = useResource(load);
  const overview = result.state === 'ready' ? result.data : result.state === 'loading' ? result.previousData : undefined;
  const canOpenExecution = canPage(agentPages.detail);
  return <PageGroup title={t('Agent.Task.Overview')}>
    {result.state === 'loading' && !overview && <StatusPanel kind="loading" />}
    {result.state === 'error' && <StatusPanel kind="error" error={result.error} retry={result.refresh} />}
    {overview && <>
      <DefinitionList items={[
        [t('Agent.Task.Id'), overview.task.agentTaskId],
        [t('Agent.Command.Product'), overview.task.productKeyName],
        [t('Agent.Command.Version'), overview.task.productVersion],
        [t('Agent.Task.OriginalRequest'), <span className="whitespace-pre-wrap break-words">{overview.task.originalRequest}</span>],
      ]} />
      <div className="grid min-w-0 gap-3 md:grid-cols-2 xl:grid-cols-4">
        {overview.stages.map(stage => <PageGroup key={stage.agentDefinitionKey}
          title={t('Agent.Task.Stage.' + stageNames[stage.agentDefinitionKey])}>
          {stage.hasPendingRun && <p role="status" className="text-sm">{t('Agent.Task.Unsettled')}</p>}
          {stage.latestRun ? <>
            <DefinitionList items={[
              [t('Agent.Task.LatestAttempt'), stage.latestRun.runId],
              [t('Common.Status'), t('Agent.Execution.State.' + stage.latestRun.state)],
            ]} />
            {canOpenExecution && <Link className="text-primary underline" to={runPath(stage.latestRun.runId)}>
              {t('Agent.Task.ViewRun')}
            </Link>}
            {stage.latestResult && stage.latestResult.runId !== stage.latestRun.runId &&
              <p className="min-w-0 text-sm">
                {canOpenExecution ? <Link className="text-primary underline" to={runPath(stage.latestResult.runId)}>
                  {t('Agent.Task.LastResult', { runId: stage.latestResult.runId })}
                </Link> : t('Agent.Task.LastResult', { runId: stage.latestResult.runId })}
              </p>}
          </> : <>
            <p className="text-sm">{t('Agent.Task.NoStageRun')}</p>
            {stage.agentDefinitionKey === agentRole.analyst && canSubmit && result.state === 'ready' &&
              <Button variant="primary" onClick={onStart}>{t('Agent.Task.StartAnalysis')}</Button>}
          </>}
        </PageGroup>)}
      </div>
      {overview.history && (overview.history.length > 0 || cursor) && <PageGroup title={t('Agent.Execution.History')}>
        <DataTable label={t('Agent.Execution.History')} rows={overview.history} rowId={run => run.runId} resizable columns={[
          { key: 'id', title: t('Agent.Execution.Run'), render: run => canOpenExecution
            ? <Link className="text-primary underline" to={runPath(run.runId)}>{run.runId}</Link> : run.runId },
          { key: 'stage', title: t('Agent.Command.Agent'), render: run => {
            const stage = overview.stages.find(item => item.agentDefinitionKey === run.agentDefinitionKey);
            return stage ? t('Agent.Task.Stage.' + stageNames[stage.agentDefinitionKey]) : '—';
          } },
          { key: 'state', title: t('Common.Status'), render: run => t('Agent.Execution.State.' + run.state) },
          { key: 'accepted', title: t('Agent.Execution.Accepted'), render: run => date(run.acceptedAtUtc) },
        ]} />
        <div className="flex flex-wrap gap-2">
          <Button disabled={!cursor || result.state !== 'ready'} onClick={() => setCursors(values => values.slice(0, -1))}>
            {t('Agent.Execution.Previous')}
          </Button>
          <Button disabled={!overview.hasOlderRuns || result.state !== 'ready'} onClick={() => {
            const last = overview.history?.at(-1);
            if (last) setCursors(values => [...values, last.runId]);
          }}>{t('Agent.Execution.Next')}</Button>
        </div>
      </PageGroup>}
    </>}
    <div className="flex flex-wrap gap-2">
      <Button disabled={result.state === 'loading'} onClick={result.refresh}>{t('Refresh', undefined, 'Core')}</Button>
      <Button onClick={onClose}>{t('Close', undefined, 'Core')}</Button>
    </div>
  </PageGroup>;
}
