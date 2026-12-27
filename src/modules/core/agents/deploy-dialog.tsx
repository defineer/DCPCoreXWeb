import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSession } from '@/app/session';
import { useGlobalization } from '@/shared/globalization';
import { withQuery } from '@/shared/http';
import { DefinitionList } from '@/shared/ui/page';
import { Button, Field, Modal, SelectField } from '@/shared/ui/primitives';
import { agentCommand, agentRole } from './agent-constants';
import { submitAgentCommand, type AgentCommandDetail } from './agent-command-api';
import { identifier } from './deployment-settings';

export function DeployDialog({ testing, blocked, refresh }: {
  testing: AgentCommandDetail; blocked: string; refresh: () => void;
}) {
  const { t, error } = useGlobalization();
  const { http } = useSession();
  const navigate = useNavigate();
  const [draft, setDraft] = useState<{ source: AgentCommandDetail; name: string; release: string }>();
  const [failure, setFailure] = useState('');
  const [pending, setPending] = useState(false);
  const sending = useRef(false);
  const request = useRef<{ identity: string; key: string } | undefined>(undefined);
  const source = draft?.source;
  const profile = source?.deploymentChoices?.find(item => item.name === draft?.name);
  const stale = !!source && (blocked !== '' || source.run.runId !== testing.run.runId ||
    source.resultId !== testing.resultId || source.stageReview?.reviewId !== testing.stageReview?.reviewId ||
    source.testedRevision !== testing.testedRevision || source.deploymentVersion !== testing.deploymentVersion);
  const label = (key: string) => t('Agent.Deploy.' + key);

  async function deploy() {
    if (!draft || !source || !profile || stale || sending.current || !identifier(draft.release) ||
      !source.agentTaskId || !source.run.productKeyName || !source.run.productVersion || !source.run.taskId ||
      !source.stageReview?.approved || !source.testedRevision || !source.deploymentVersion || !source.resultId) return;
    const command = {
      type: agentCommand.coding, agent: agentRole.deployer,
      instructions: 'DEPLOY ' + profile.name + ' ' + draft.release,
      context: {
        agentTaskId: source.agentTaskId, taskId: source.run.taskId, productKeyName: source.run.productKeyName,
        productVersion: source.run.productVersion, predecessorRunId: source.run.runId,
        predecessorResultId: source.resultId, predecessorApprovalId: source.stageReview.reviewId,
        revision: source.testedRevision, deploymentVersion: source.deploymentVersion,
      },
    } as const;
    const identity = JSON.stringify(command);
    const key = request.current?.identity === identity ? request.current.key : crypto.randomUUID();
    request.current = { identity, key };
    sending.current = true;
    setPending(true);
    setFailure('');
    try {
      const run = await submitAgentCommand(http, key, command);
      navigate(withQuery('/agentexecutiondetail', { runId: run.runId }));
    } catch (reason) {
      setFailure(error(reason, true));
      refresh();
    } finally {
      sending.current = false;
      setPending(false);
    }
  }

  function close() { if (!sending.current) setDraft(undefined); }
  return <>
    <Button variant="primary" disabled={!!blocked || pending} onClick={() => {
      setFailure('');
      setDraft({ source: testing, name: '', release: '' });
    }}>{label('Deploy')}</Button>
    {draft && source && <Modal title={label('Confirm')} onClose={close}>
      <div className="grid min-w-0 gap-3">
        <DefinitionList items={[
          [t('Agent.Command.Product'), source.run.productKeyName], [t('Agent.Command.Version'), source.run.productVersion],
          [t('Agent.Task.Stage.Testing'), source.run.runId], [t('Agent.Command.Result'), source.resultId],
          [label('Review'), source.stageReview?.reviewId], [label('Commit'), source.testedRevision],
        ]} />
        <SelectField label={label('Profile')} value={draft.name} disabled={pending || stale}
          options={[{ value: '', label: '—' }, ...(source.deploymentChoices ?? []).map(p => ({ value: p.name, label: p.name }))]}
          onChange={name => { setDraft({ ...draft, name }); setFailure(''); }} />
        <Field label={label('Release')} maxLength={128} value={draft.release} readOnly={pending || stale}
          error={draft.release && !identifier(draft.release) ? label('InvalidRelease') : undefined}
          onChange={release => { setDraft({ ...draft, release }); setFailure(''); }} />
        {profile && <DefinitionList items={[
          [label('Environment'), profile.environment], [label('Components'), profile.components.join(', ')],
          [label('Actions'), profile.actions.map(label).join(' → ')],
        ]} />}
        {stale && <p role="alert">{label('Stale')}</p>}
        {failure && <p role="alert" className="break-words text-destructive">{failure}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button disabled={pending} onClick={close}>{t('Close', undefined, 'Core')}</Button>
          <Button variant="primary" disabled={pending || stale || !profile || !identifier(draft.release)}
            onClick={() => void deploy()}>{pending ? t('Common.Loading') : label('Confirm')}</Button>
        </div>
      </div>
    </Modal>}
  </>;
}
