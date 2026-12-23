import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useSession } from '@/app/session';
import { useWorkspace } from '@/app/workspace';
import { useGlobalization } from '@/shared/globalization';
import { withQuery } from '@/shared/http';
import { useResource } from '@/shared/resource';
import { DefinitionList, PageGroup, StatusPanel } from '@/shared/ui/page';
import { Button } from '@/shared/ui/primitives';
import { getAgentTaskOverview } from './agent-command-api';
import { agentPages } from './agent-permissions';

const stageNames = { AnalystAgent: 'Analysis', ArchitectAgent: 'Architecture', DeveloperAgent: 'Development' } as const;
const runPath = (runId: string) => withQuery('/agentexecutiondetail', { runId });

export function AgentTaskOverview({ taskId, canSubmit, onStart, onClose }: {
  taskId: string; canSubmit: boolean; onStart: () => void; onClose: () => void;
}) {
  const { http } = useSession();
  const { canPage } = useWorkspace();
  const { t } = useGlobalization();
  const load = useCallback((signal: AbortSignal) => getAgentTaskOverview(http, taskId, signal), [http, taskId]);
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
      <div className="grid min-w-0 gap-3 md:grid-cols-3">
        {overview.stages.map(stage => <PageGroup key={stage.agentDefinitionKey}
          title={t('Agent.Task.Stage.' + stageNames[stage.agentDefinitionKey])}>
          {stage.latestRun ? <>
            <DefinitionList items={[
              [t('Agent.Execution.Run'), stage.latestRun.runId],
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
            {stage.agentDefinitionKey === 'AnalystAgent' && canSubmit && result.state === 'ready' &&
              <Button variant="primary" onClick={onStart}>{t('Agent.Task.StartAnalysis')}</Button>}
          </>}
        </PageGroup>)}
      </div>
    </>}
    <div className="flex flex-wrap gap-2">
      <Button disabled={result.state === 'loading'} onClick={result.refresh}>{t('Refresh', undefined, 'Core')}</Button>
      <Button onClick={onClose}>{t('Close', undefined, 'Core')}</Button>
    </div>
  </PageGroup>;
}
