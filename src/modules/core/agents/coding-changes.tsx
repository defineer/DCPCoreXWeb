import { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { withQuery } from '@/shared/http';
import { useSession } from '@/app/session';
import { useWorkspace } from '@/app/workspace';
import { useGlobalization } from '@/shared/globalization';
import { useResource } from '@/shared/resource';
import { DataTable, type Column } from '@/shared/ui/data-table';
import { useDialogManager } from '@/shared/ui/dialog-manager';
import { DefinitionList, PageGroup, StatusPanel } from '@/shared/ui/page';
import { Button } from '@/shared/ui/primitives';
import { toast } from '@/shared/ui/toasts';
import { getCodingChanges, reviewCodingAssignment, type AgentRun, type CodingChange } from './agent-command-api';
import { agentActions, agentPages } from './agent-permissions';

const actions = [
  { label: 'Merge', action: 'ApproveAndMergeCodingAssignment', grant: agentActions.merge, allowed: 'canMerge' },
  { label: 'Reject', action: 'RejectCodingAssignment', grant: agentActions.reject, allowed: 'canReject' },
  { label: 'Push', action: 'PushCodingVersionBranch', grant: agentActions.push, allowed: 'canPush' },
] as const;

type CodingAction = typeof actions[number];

export function CodingChanges({ run, refresh, outdated, developerRevision }: {
  run: AgentRun; refresh: () => void; outdated?: boolean; developerRevision?: string | null;
}) {
  const { http } = useSession();
  const { canAction } = useWorkspace();
  const { t, number, date } = useGlobalization();
  const confirm = useDialogManager();
  const [failure, setFailure] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const load = useCallback((signal: AbortSignal) => getCodingChanges(http, run.runId, signal), [http, run]);
  const result = useResource(load);
  const review = result.state === 'ready' ? result.data : undefined;
  const includesTests = developerRevision && review && developerRevision !== review.resultRevision;
  const columns: Column<CodingChange>[] = [
    { key: 'file', title: t('Agent.Changes.File'), render: file =>
      <span className="whitespace-pre-wrap break-all">{file.previousPath ? file.previousPath + ' → ' : ''}{file.path}</span> },
    { key: 'type', title: t('Agent.Changes.Type'), render: file => t('Agent.Changes.' + file.changeType) },
  ];

  async function submit({ label, action, grant }: CodingAction, verify = false) {
    if (!review || pending.current || !canAction(agentPages.detail, grant)) return;
    if (verify && !review.mergeRunId) return;
    pending.current = true;
    setBusy(true);
    setFailure(undefined);
    try {
      const confirmation = includesTests && label === 'Merge' ? 'MergeTests' : label;
      if (!verify && !await confirm({ message: t('Agent.Changes.' + confirmation + 'Confirm', {
        commit: review.resultRevision.slice(0, 12), task: review.assignmentBranch,
        branch: review.versionBranch, head: review.versionRevision.slice(0, 12),
      }), accept: t('Agent.Changes.' + label), reject: t('Cancel', undefined, 'Core') })) return;
      try {
        await reviewCodingAssignment(http, run, review, action, verify ? review.mergeRunId ?? undefined : undefined);
        toast.success(t('Agent.Changes.Updated'));
      } catch (error) {
        setFailure(error);
      } finally {
        refresh();
      }
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return <PageGroup title={t('Agent.Changes.Title')}>
    {failure != null && <StatusPanel kind="error" error={failure} />}
    {result.state === 'error' ? <StatusPanel kind="error" error={result.error} retry={result.refresh} />
      : !review ? <StatusPanel kind="loading" /> : <>
        <DefinitionList items={[
          [t('Agent.Changes.Task'), review.assignmentBranch],
          [t('Agent.Changes.Target'), review.versionBranch],
          ...(includesTests ? [[t('Agent.Task.TestRevision'), developerRevision] as [string, string]] : []),
          [t(includesTests ? 'Agent.Changes.TestCommit' : 'Agent.Changes.Commit'), review.resultRevision],
          [t('Agent.Changes.Head'), review.versionRevision],
          [t('Agent.Changes.Approval'), t('Agent.Changes.' + (review.decision ?? 'Pending'))],
          [t('Agent.Changes.Status'), t('Agent.Changes.' + review.status)],
          [t('Agent.Changes.Files'), number.format(review.files.length)],
        ]} />
        {review.mergeRunId && <Link className="underline" to={withQuery('/agentexecutiondetail', { runId: review.mergeRunId })}>
          {t('Agent.Task.Stage.Merge')} · {review.mergeRunId}
        </Link>}
        {review.pushedAtUtc && <p>{t('Agent.Changes.Pushed')} · {date(review.pushedAtUtc)}</p>}
        {review.files.length > 0 && <DataTable label={t('Agent.Changes.Files')} columns={columns}
          rows={review.files} rowId={file => file.path} resizable />}
        <div className="flex flex-wrap gap-2">
          {actions.map(item => canAction(agentPages.detail, item.grant) &&
            <Button key={item.action} disabled={busy || !review[item.allowed] || (item.allowed === 'canMerge' && outdated)} onClick={() => void submit(item)}>
              {t('Agent.Changes.' + item.label)}
            </Button>)}
        {review.mergeRunId && review.status === 'Merging' && canAction(agentPages.detail, agentActions.merge) &&
          <Button disabled={busy} onClick={() => void submit(actions[0], true)}>{t('Agent.Changes.VerifyMerge')}</Button>}
        {review.mergeRunId && review.status === 'Pushing' && canAction(agentPages.detail, agentActions.push) &&
          <Button disabled={busy} onClick={() => void submit(actions[2], true)}>{t('Agent.Changes.VerifyPush')}</Button>}
        </div>
      </>}
  </PageGroup>;
}
