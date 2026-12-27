import { useDialogManager } from '@/shared/ui/dialog-manager';
import { DeploymentSettings } from './deployment-settings-editor';
import { deploymentError, emptyDeployment } from './deployment-settings';
import { useSession } from '@/app/session';
import { useWorkspace } from '@/app/workspace';
import { useEditForm } from '@/shared/forms';
import { useGlobalization } from '@/shared/globalization';
import { Button, CheckField, Field, FormGroup, Modal, TextAreaField, WorkspaceIcon } from '@/shared/ui/primitives';
import { ToolbarBar } from '@/shared/ui/toolbar';
import { toast } from '@/shared/ui/toasts';
import { repositoryActions, repositoryPages, saveCodingRepository, type CodingRepository } from './coding-repository-api';

function validRoot(path: string) {
  return path.split('/').every(segment => /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,49}$/.test(segment) &&
    !segment.includes('..') && !segment.endsWith('.') && !/\.lock$/i.test(segment));
}

export function CodingRepositoryEdit({ repository, onClose, onSaved }: {
  repository?: CodingRepository; onClose: () => void; onSaved: () => void;
}) {
  const { http } = useSession();
  const { canAction, canPage } = useWorkspace();
  const { t, error } = useGlobalization();
  const confirm = useDialogManager();
  const form = useEditForm({
    deployment: repository?.deployment ?? emptyDeployment(),
    productKeyName: repository?.productKeyName ?? '',
    displayName: repository?.displayName ?? '',
    isActive: repository?.isActive ?? false,
    testRoots: repository?.testRoots?.join('\n') ?? '',
  });
  const readOnly = !canPage(repositoryPages.editor) || !canAction(repositoryPages.editor, repositoryActions.save) ||
    !canAction(repositoryPages.list, repository ? repositoryActions.edit : repositoryActions.new);
  const disabled = readOnly || form.pending;

  async function submit() {
    if (disabled) return;
    const changedDeployment = form.isModified('deployment');
    const clearing = changedDeployment && !form.values.deployment.profiles.length;
    if (clearing && !repository?.deployment?.profiles.length) {
      toast.error(t('Agent.Deploy.NeedProfile'));
      return;
    }
    if (clearing && !await confirm({ message: t('Agent.Deploy.Clear'), accept: t('Agent.Deploy.Disable'),
      reject: t('Common.Continue') })) return;
    const problem = changedDeployment && deploymentError(form.values.deployment);
    const testRoots = form.values.testRoots.split(/\r?\n/).map(path => path.trim()).filter(Boolean);
    await form.submit(snapshot => ({
      ...(problem && { deployment: t('Agent.Deploy.' + problem) }),
      ...(!snapshot.productKeyName.trim() && { productKeyName: t('Common.Required') }),
      ...(!snapshot.displayName.trim() && { displayName: t('Common.Required') }),
      ...(!testRoots.every(validRoot) && { testRoots: t('Agent.Repository.InvalidRoot') }),
      ...(new Set(testRoots).size !== testRoots.length && { testRoots: t('Agent.Repository.DuplicateRoot') }),
    }), async snapshot => {
      const changed = !repository || snapshot.testRoots !== (repository.testRoots?.join('\n') ?? '');
      await saveCodingRepository(http, {
        ...snapshot, testRoots: changed ? testRoots : undefined,
        deployment: changedDeployment ? snapshot.deployment : undefined,
        deploymentVersion: changedDeployment ? repository?.deploymentVersion : undefined,
      }, repository?.id);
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
      {(!repository || repository.testRoots !== undefined) && <FormGroup title={t('Agent.Repository.TesterAccess')}>
        <TextAreaField label={t('Agent.Repository.Roots')} value={form.values.testRoots} rows={3}
          readOnly={disabled} error={form.errors.testRoots} onChange={value => form.change('testRoots', value)} />
        <p className="text-sm text-muted-foreground">{t('Agent.Repository.RootHint')}</p>
      </FormGroup>}
      <DeploymentSettings disabled={disabled} value={form.values.deployment} change={v => form.change('deployment', v)}
        error={form.errors.deployment} />
      <FormGroup title={t('Common.Status')}>
        <CheckField label={t('Common.Active')} value={form.values.isActive}
          disabled={disabled || (!repository?.isProvisioned && !form.values.isActive)}
          onChange={value => form.change('isActive', value)} />
        {!repository?.isProvisioned && <p className="text-sm">{t('Agent.Repository.NeedsProvisioning')}</p>}
      </FormGroup>
    </form>
  </Modal>;
}

