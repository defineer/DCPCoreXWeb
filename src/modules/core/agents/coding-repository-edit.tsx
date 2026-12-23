import { useSession } from '@/app/session';
import { useWorkspace } from '@/app/workspace';
import { useEditForm } from '@/shared/forms';
import { useGlobalization } from '@/shared/globalization';
import { Button, CheckField, Field, FormGroup, Modal, WorkspaceIcon } from '@/shared/ui/primitives';
import { ToolbarBar } from '@/shared/ui/toolbar';
import { toast } from '@/shared/ui/toasts';
import { repositoryActions, repositoryPages, saveCodingRepository, type CodingRepository } from './coding-repository-api';

export function CodingRepositoryEdit({ repository, onClose, onSaved }: {
  repository?: CodingRepository; onClose: () => void; onSaved: () => void;
}) {
  const { http } = useSession();
  const { canAction, canPage } = useWorkspace();
  const { t, error } = useGlobalization();
  const form = useEditForm({
    productKeyName: repository?.productKeyName ?? '',
    displayName: repository?.displayName ?? '',
    isActive: repository?.isActive ?? false,
  });
  const readOnly = !canPage(repositoryPages.editor) || !canAction(repositoryPages.editor, repositoryActions.save) ||
    !canAction(repositoryPages.list, repository ? repositoryActions.edit : repositoryActions.new);
  const disabled = readOnly || form.pending;

  async function submit() {
    if (readOnly) return;
    await form.submit(snapshot => ({
      ...(!snapshot.productKeyName.trim() && { productKeyName: t('Common.Required') }),
      ...(!snapshot.displayName.trim() && { displayName: t('Common.Required') }),
    }), async snapshot => {
      await saveCodingRepository(http, snapshot, repository?.id);
      return snapshot;
    }, failure => toast.error(error(failure, true)), () => {
      toast.success(t('Common.Saved'));
      onSaved();
    });
  }

  return <Modal title={t('Agent.Repository.Edit')} workspace onClose={() => void form.requestClose(onClose)}>
    <form className="grid gap-3" onSubmit={event => { event.preventDefault(); void submit(); }}>
      <ToolbarBar>
        {!readOnly && <Button type="submit" variant="ghost" disabled={form.pending}>
          <WorkspaceIcon name="save" />{t('Save', undefined, 'Core')}
        </Button>}
        <Button variant="ghost" disabled={form.pending} onClick={() => void form.requestClose(onClose)}>
          <WorkspaceIcon name="close" />{t('Close', undefined, 'Core')}
        </Button>
      </ToolbarBar>
      <FormGroup title={t('Common.Details')}>
        <Field label={t('Agent.Repository.Key')} value={form.values.productKeyName} maxLength={50}
          readOnly={disabled || !!repository} error={form.errors.productKeyName}
          onChange={value => form.change('productKeyName', value)} />
        <Field label={t('Agent.Repository.Name')} value={form.values.displayName} maxLength={100}
          readOnly={disabled} error={form.errors.displayName} onChange={value => form.change('displayName', value)} />
      </FormGroup>
      <FormGroup title={t('Common.Status')}>
        <CheckField label={t('Common.Active')} value={form.values.isActive}
          disabled={disabled || (!repository?.isProvisioned && !form.values.isActive)}
          onChange={value => form.change('isActive', value)} />
        {!repository?.isProvisioned && <p className="text-sm">{t('Agent.Repository.NeedsProvisioning')}</p>}
      </FormGroup>
    </form>
  </Modal>;
}

