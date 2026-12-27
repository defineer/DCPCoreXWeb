import { useGlobalization } from '@/shared/globalization';
import { DefinitionList } from '@/shared/ui/page';
import type { AgentCommandDetail, AgentRun } from './agent-command-api';
import { agentRole, agentState } from './agent-constants';

export function deploymentReason(code?: string | null) {
  return code?.startsWith('Deployment') ? code.slice('Deployment'.length) : undefined;
}

export function RunStatus({ run }: { run: AgentRun }) {
  const { t } = useGlobalization();
  const state = t('Agent.Execution.State.' + run.state);
  if (run.agentDefinitionKey !== agentRole.deployer) return <>{state}</>;
  const status = deploymentReason(run.outcomeCode) ?? (run.state === agentState.completed ? 'Unconfirmed' : null);
  return <>{state}{status && <strong className="block">{t('Agent.Deploy.' + status)}</strong>}</>;
}

export function DeploymentResult({ detail }: { detail: AgentCommandDetail }) {
  const { t } = useGlobalization();
  const result = detail.deploymentResult;
  const label = (name: string) => t('Agent.Deploy.' + name);
  if (!result) return <p role="status"><RunStatus run={detail.run} /></p>;
  return <section className="grid min-w-0 gap-3">
    <h3 role="status" className="font-semibold">{label('Outcome')} · {label(result.status)}</h3>
    {result.partialInstallation && <p role="alert" className="text-destructive">{label('Partial')}</p>}
    <DefinitionList items={[
      [label('Profile'), result.target], [label('Environment'), result.environment],
      [label('Release'), result.release], [label('Commit'), result.revision],
      [label('Components'), result.components.join(', ')], [label('Actions'), result.actions.map(label).join(' → ')],
      [label('Run'), result.deploymentRunId], [label('Exit'), result.exitCode],
    ]} />
    <ol className="list-inside list-decimal">
      {result.operations?.map(operation => {
        const [action, status] = operation.split('/');
        return <li key={operation}>{label(action)} · {label(status)}</li>;
      })}
    </ol>
  </section>;
}
