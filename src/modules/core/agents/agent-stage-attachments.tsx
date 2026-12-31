import { useMemo, useState } from 'react';
import { useSession } from '@/app/session';
import { useGlobalization } from '@/shared/globalization';
import { objectDocumentOperations } from '@/shared/document-operations';
import { DocumentsToolbarButton, ObjectDocuments } from '@/shared/ui/documents';
import { setAgentTaskDocumentActive } from './agent-command-api';

export function AgentStageAttachments({ taskId, canEdit, canSetActive = canEdit }: {
  taskId: string;
  canEdit: boolean;
  canSetActive?: boolean;
}) {
  const { http } = useSession();
  const { t } = useGlobalization();
  const [open, setOpen] = useState(false);
  const operations = useMemo(() => ({
    ...objectDocumentOperations(http, 'AgentTask', taskId),
    setActive: (id: string, active: boolean, signal: AbortSignal) => setAgentTaskDocumentActive(http, taskId, id, active, signal),
  }), [http, taskId]);

  return <>
    <DocumentsToolbarButton allow={{ view: true, upload: canEdit, delete: false }} onOpen={() => setOpen(true)} />
    <p className="text-sm text-muted-foreground">{t('Agent.Task.DocumentInputs')}</p>
    {open && <ObjectDocuments operations={operations} allow={{ view: true, upload: canEdit, delete: false, setActive: canSetActive }}
      versioned onClose={() => setOpen(false)} />}
  </>;
}
