import { useCallback, useRef, useState } from 'react';
import { useSession } from '@/app/session';
import { useWorkspace } from '@/app/workspace';
import { useGlobalization } from '@/shared/globalization';
import { useResource } from '@/shared/resource';
import { DataTable, type Column } from '@/shared/ui/data-table';
import { useDialogManager } from '@/shared/ui/dialog-manager';
import { DefinitionList, PageGroup, StatusPanel } from '@/shared/ui/page';
import { Button } from '@/shared/ui/primitives';
import { toast } from '@/shared/ui/toasts';
import { getCodingChanges, reviewCodingAssignment, type AgentRun, type CodingChange, type ReviewAction } from './agent-command-api';

const actions = [
  ['Merge', 'ApproveAndMergeCodingAssignment', 'canMerge'],
  ['Reject', 'RejectCodingAssignment', 'canReject'],
  ['Push', 'PushCodingVersionBranch', 'canPush'],
] as const;

export function CodingChanges({ run, refresh }: { run: AgentRun; refresh: () => void }) {
  const { http } = useSession();
  const { canAction } = useWorkspace();
  const { t } = useGlobalization();
  const confirm = useDialogManager();
  const [failure, setFailure] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const load = useCallback((signal: AbortSignal) => getCodingChanges(http, run.runId, signal), [http, run]);
  const result = useResource(load);
  const review = result.state === 'ready' ? result.data : undefined;
  const columns: Column<CodingChange>[] = [
    { key: 'file', title: t('Agent.Changes.File'), render: file =>
      <span className="whitespace-pre-wrap break-all">{file.previousPath ? file.previousPath + ' → ' : ''}{file.path}</span> },
    { key: 'type', title: t('Agent.Changes.Type'), render: file => t('Agent.Changes.' + file.changeType) },
  ];

  async function submit(label: string, action: ReviewAction) {
    if (!review || pending.current || !canAction('WebAgentExecutionDetail', 'Web' + action)) return;
    pending.current = true;
    setBusy(true);
    setFailure(undefined);
    try {
      if (!await confirm({ message: t('Agent.Changes.' + label + 'Confirm', {
        commit: review.assignmentRevision.slice(0, 12), branch: review.versionBranch, head: review.versionRevision.slice(0, 12),
      }), accept: t('Agent.Changes.' + label), reject: t('Cancel', undefined, 'Core') })) return;
      try {
        await reviewCodingAssignment(http, run, review, action);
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
          [t('Agent.Changes.Commit'), review.assignmentRevision],
          [t('Agent.Changes.Head'), review.versionRevision],
          [t('Agent.Changes.Approval'), t('Agent.Changes.' + review.approvalStatus)],
          [t('Agent.Changes.Status'), t('Agent.Changes.' + review.status)],
          [t('Agent.Changes.Files'), String(review.files.length)],
        ]} />
        {review.files.length > 0 && <DataTable label={t('Agent.Changes.Files')} columns={columns}
          rows={review.files} rowId={file => file.path} resizable />}
        <div className="flex flex-wrap gap-2">
          {actions.map(([label, action, allowed]) => canAction('WebAgentExecutionDetail', 'Web' + action) &&
            <Button key={action} disabled={busy || !review[allowed]} onClick={() => void submit(label, action)}>
              {t('Agent.Changes.' + label)}
            </Button>)}
        </div>
      </>}
  </PageGroup>;
}
