import { useMemo, useState } from 'react';
import { useSession } from '@/app/session';
import { useGlobalization } from '@/shared/globalization';
import { objectDocumentOperations, type DocumentVersionPin } from '@/shared/document-operations';
import { ApiFailure } from '@/shared/http';
import { DocumentsToolbarButton, ObjectDocuments } from '@/shared/ui/documents';
import { Button } from '@/shared/ui/primitives';

export function AgentStageAttachments({ taskId, pins, inherited, canEdit, onChange }: {
  taskId: string; pins: readonly DocumentVersionPin[]; inherited: readonly DocumentVersionPin[];
  canEdit: boolean; onChange: (pins: DocumentVersionPin[]) => void;
}) {
  const { http } = useSession();
  const { t } = useGlobalization();
  const [open, setOpen] = useState(false);
  const operations = useMemo(() => objectDocumentOperations(http, 'AgentTask', taskId), [http, taskId]);

  async function toggle(documentObjectId: string, versionId: string, signal: AbortSignal) {
    const current = pins.find(pin => pin.documentObjectId === documentObjectId);
    if (current?.versionId === versionId) {
      onChange(pins.filter(pin => pin.documentObjectId !== documentObjectId));
      return;
    }
    if (!current && pins.length >= 8)
      throw new ApiFailure('command', 0, { message: t('Agent.Task.InputLimit') });

    const { blob } = await operations.download(documentObjectId, signal, versionId);
    if (blob.size === 0 || blob.size > 32 * 1024)
      throw new ApiFailure('command', 0, { message: t('Agent.Task.InputLimit') });
    const bytes = await blob.arrayBuffer();
    try {
      const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/.test(text)) throw new TypeError();
    } catch {
      throw new ApiFailure('command', 0, { message: t('Agent.Task.InputTextOnly') });
    }
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    if (signal.aborted) return;
    const pin = { documentObjectId, versionId,
      contentDigest: Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('') };
    onChange(current ? pins.map(item => item.documentObjectId === documentObjectId ? pin : item) : [...pins, pin]);
  }

  return <>
    <DocumentsToolbarButton allow={{ view: true, upload: canEdit, delete: false }} onOpen={() => setOpen(true)} />
    {!!pins.length && <section aria-label={t('Agent.Task.SelectedInputs')}>
      <h3 className="text-sm font-semibold">{t('Agent.Task.SelectedInputs')}</h3>
      <ul className="grid gap-1 text-sm">
        {pins.map(pin => <li key={pin.documentObjectId} className="flex flex-wrap items-center gap-2">
          <span>{t('Agent.Task.DocumentVersion', { documentId: pin.documentObjectId, versionId: pin.versionId })}</span>
          {inherited.some(item => pin.documentObjectId === item.documentObjectId && pin.versionId === item.versionId) &&
            <span className="text-muted-foreground">{t('Agent.StageReview.Inherited')}</span>}
          {canEdit && <Button onClick={() => onChange(pins.filter(item => item.documentObjectId !== pin.documentObjectId))}>
            {t('Common.RemoveInput')}
          </Button>}
        </li>)}
      </ul>
    </section>}
    {open && <ObjectDocuments operations={operations} allow={{ view: true, upload: canEdit, delete: false }}
      versioned selection={canEdit ? { selectedVersion: id => pins.find(pin => pin.documentObjectId === id)?.versionId, toggle }
        : undefined} onClose={() => setOpen(false)} />}
  </>;
}
