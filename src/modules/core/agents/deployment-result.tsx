import { useState } from 'react';
import { useSession } from '@/app/session';
import { useGlobalization } from '@/shared/globalization';
import { DefinitionList } from '@/shared/ui/page';
import { Button, Field, SelectField } from '@/shared/ui/primitives';
import { saveAgentCodingStageReview, type AgentCommandDetail, type AgentRun } from './agent-command-api';
import { agentState } from './agent-constants';

export function deploymentReason(code?: string | null) {
  return code?.startsWith('Deployment') ? code.slice('Deployment'.length) : undefined;
}

export function RunStatus({ run }: { run: AgentRun }) {
  const { t } = useGlobalization();
  const state = t('Agent.Execution.State.' + run.state);
  if (run.codingStage !== 'Deployment' && run.codingStage !== 'DeploymentPlanning') return <>{state}</>;
  const status = deploymentReason(run.outcomeCode) ?? (run.state === agentState.completed ? 'Unconfirmed' : null);
  return <>{state}{status && <strong className="block">{t('Agent.Deploy.' + status)}</strong>}</>;
}

function Resolution({ detail, refresh }: { detail: AgentCommandDetail; refresh: () => void }) {
  const { http } = useSession();
  const { t, error } = useGlobalization();
  const label = (key: string) => t('Agent.Deploy.' + key);
  const [status, setStatus] = useState('');
  const [feedback, setFeedback] = useState('');
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState('');
  async function save() {
    if (pending || !detail.resultId || !status || !feedback.trim()) return;
    setPending(true);
    try {
      await saveAgentCodingStageReview(http, { runId: detail.run.runId, resultId: detail.resultId,
        previousReviewId: '0', answers: [], feedback: feedback.trim(), decision: status === 'Succeeded' ? 'Approved' : 'Rejected' });
      refresh();
    } catch (reason) {
      setFailure(error(reason, true));
      setPending(false);
    }
  }
  return <>
    <SelectField label={label('Verified')} value={status} disabled={pending} onChange={setStatus}
      options={['', 'Succeeded', 'Failed'].map(value => ({ value, label: value ? label(value) : '—' }))} />
    <Field label={label('Evidence')} value={feedback} readOnly={pending} maxLength={4000} onChange={setFeedback} />
    {failure && <p role="alert">{failure}</p>}
    <Button disabled={pending || !status || !feedback.trim()} onClick={() => void save()}>{label('Record')}</Button>
  </>;
}

export function DeploymentResult({ detail, resolve }: { detail: AgentCommandDetail; resolve?: () => void }) {
  const { t } = useGlobalization();
  const result = detail.deploymentResult;
  const label = (name: string) => t('Agent.Deploy.' + name);
  if (!result) return <p role="status"><RunStatus run={detail.run} /></p>;
  return <section className="grid min-w-0 gap-3">
    <h3 role="status" className="font-semibold">{result.status === 'Planned' ? label('Planned') : label('Outcome') + ' · ' + label(result.status)}</h3>
    {result.partialInstallation && <p role="alert" className="text-destructive">{label('Partial')}</p>}
    <DefinitionList items={[
      [label('Profile'), result.target], [label('Environment'), result.environment],
      [label('Release'), result.release], [label('Commit'), result.revision],
      [label('Components'), result.components.join(', ')], [label('Actions'), result.actions.map(label).join(' → ')],
      [label('Run'), result.deploymentRunId], [label('Exit'), result.exitCode],
    ]} />
    {result.failure && <p className="break-words"><strong>{label('Failure')}</strong> · {result.failure}</p>}
    {result.advice && <div className="min-w-0">
      <strong>{label('Advice')}</strong>
      <p className="whitespace-pre-wrap break-words">{result.advice}</p>
    </div>}
    {!result.advice && result.settingsVersion && <p role="status">{label('AdviceUnavailable')}</p>}
    <ol className="list-inside list-decimal">
      {result.operations?.map(operation => {
        const [action, status] = operation.split('/');
        return <li key={operation}>{label(action)} · {label(status)}</li>;
      })}
    </ol>
    {result.status === 'Unconfirmed' && (detail.stageReview?.decision
      ? <DefinitionList items={[[label('Verified'), label(detail.stageReview.decision === 'Approved' ? 'Succeeded' : 'Failed')],
        [label('Evidence'), detail.stageReview.feedback]]} />
      : <>
        <p role="alert">{label('Unresolved')}</p>
        {resolve && detail.resultId && <Resolution detail={detail} refresh={resolve} />}
      </>)}
  </section>;
}
