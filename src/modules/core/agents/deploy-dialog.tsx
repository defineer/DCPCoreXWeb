import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSession } from '@/app/session';
import { useGlobalization } from '@/shared/globalization';
import { withQuery } from '@/shared/http';
import { DefinitionList } from '@/shared/ui/page';
import { Button, Field, Modal, SelectField } from '@/shared/ui/primitives';
import { agentCommand, agentRole, agentState } from './agent-constants';
import { submitAgentCommand, type AgentCommandDetail } from './agent-command-api';
import { identifier } from './deployment-settings';

export function DeployDialog({ testing, blocked, refresh, plan, outdated, retry }: {
  plan?: AgentCommandDetail; outdated: boolean; retry: boolean;
  testing: AgentCommandDetail; blocked: string; refresh: () => void;
}) {
  const { t, error } = useGlobalization();
  const { http } = useSession();
  const navigate = useNavigate();
  const [draft, setDraft] = useState<{ source: AgentCommandDetail; name: string; release: string; authorization?: string }>();
  const [failure, setFailure] = useState('');
  const [pending, setPending] = useState(false);
  const sending = useRef(false);
  const request = useRef<{ identity: string; key: string } | undefined>(undefined);
  const source = draft?.source;
  const revision = source?.run.state === agentState.skipped ? source.baseRevision : source?.testedRevision;
  const currentRevision = testing.run.state === agentState.skipped ? testing.baseRevision : testing.testedRevision;
  const profile = source?.deploymentChoices?.find(item => item.name === draft?.name);
  const reviewed = plan?.deploymentResult?.status === 'Planned' ? plan.deploymentResult : undefined;
  const invalid = outdated || !plan?.resultId || !reviewed?.advice || reviewed.settingsVersion !== testing.deploymentVersion ||
    plan.predecessorRunId !== testing.run.runId || plan.predecessorResultId !== testing.resultId ||
    reviewed.revision !== currentRevision;
  const authorizing = !!draft?.authorization;
  const stale = !!source && (blocked !== '' ||
    (authorizing && (invalid || plan?.resultId !== draft?.authorization)) || source.run.runId !== testing.run.runId ||
    source.resultId !== testing.resultId || source.stageReview?.reviewId !== testing.stageReview?.reviewId ||
    revision !== currentRevision || source.deploymentVersion !== testing.deploymentVersion);
  const label = (key: string) => t('Agent.Deploy.' + key);

  async function deploy() {
    if (!draft || !source || !profile || profile.unresolved || stale || sending.current || !identifier(draft.release) ||
      !source.agentTaskId || !source.run.productKeyName || !source.run.productVersion ||
      !source.stageReview?.approved || !revision || !source.deploymentVersion || !source.resultId) return;
    const command = {
      type: agentCommand.coding, agent: agentRole.deployer,
      instructions: draft.authorization ? `DEPLOY ${profile.name} ${draft.release} ${draft.authorization}`
        : `PLAN ${profile.name} ${draft.release}`,
      context: {
        agentTaskId: source.agentTaskId, productKeyName: source.run.productKeyName,
        productVersion: source.run.productVersion, predecessorRunId: source.run.runId,
        predecessorResultId: source.resultId, predecessorReviewId: source.stageReview.reviewId,
        baseRevision: revision, deploymentVersion: source.deploymentVersion,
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
    }}>{retry ? t('Agent.Task.RetryStage') : label('Prepare')}</Button>
    {reviewed && (invalid ? <p role="status">{label('Expired')}</p> :
      <Button disabled={!!blocked || pending} onClick={() => {
        setFailure('');
        setDraft({ source: testing, name: reviewed.target, release: reviewed.release, authorization: plan?.resultId ?? undefined });
      }}>{label('Deploy')}</Button>)}
    {draft && source && <Modal title={label(authorizing ? 'Confirm' : 'Prepare')} onClose={close}>
      <div className="grid min-w-0 gap-3">
        <DefinitionList items={[
          [t('Agent.Command.Product'), source.run.productKeyName], [t('Agent.Command.Version'), source.run.productVersion],
          [t('Agent.Task.Stage.Testing'), source.run.runId], [t('Agent.Command.Result'), source.resultId],
          [label('Review'), source.stageReview?.reviewId], [label('Commit'), revision],
        ]} />
        {source.run.state === agentState.skipped && <p className="break-words">
          <strong>{t('Agent.Event.TestingSkipped')}</strong> · {source.stageReview?.feedback}
        </p>}
        <SelectField label={label('Profile')} value={draft.name} disabled={authorizing || pending || stale}
          options={[{ value: '', label: '—' }, ...(source.deploymentChoices ?? []).map(p => ({ value: p.name, label: p.name }))]}
          onChange={name => { setDraft({ ...draft, name }); setFailure(''); }} />
        <Field label={label('Release')} maxLength={128} value={draft.release} readOnly={authorizing || pending || stale}
          error={draft.release && !identifier(draft.release) ? label('InvalidRelease') : undefined}
          onChange={release => { setDraft({ ...draft, release }); setFailure(''); }} />
        {profile && <DefinitionList items={[
          [label('Environment'), profile.environment], [label('Components'), profile.components.join(', ')],
          [label('Actions'), profile.actions.map(label).join(' → ')],
        ]} />}
        {authorizing && <p className="whitespace-pre-wrap break-words">{reviewed?.advice}</p>}
        {profile?.unresolved && <p role="alert">{label('Unresolved')}</p>}
        {stale && <p role="alert">{label('Stale')}</p>}
        {failure && <p role="alert" className="break-words text-destructive">{failure}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Button disabled={pending} onClick={close}>{t('Close', undefined, 'Core')}</Button>
          <Button variant="primary" disabled={pending || stale || !profile || profile.unresolved || !identifier(draft.release)}
            onClick={() => void deploy()}>{pending ? t('Common.Loading') : label(authorizing ? 'Confirm' : 'Prepare')}</Button>
        </div>
      </div>
    </Modal>}
  </>;
}
