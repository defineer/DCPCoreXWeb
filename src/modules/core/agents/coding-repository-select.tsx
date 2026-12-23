import { useGlobalization } from '@/shared/globalization';
import { StatusPanel } from '@/shared/ui/page';
import { SelectField } from '@/shared/ui/primitives';
import type { useCodingRepositories } from './coding-repository-api';

export function CodingRepositorySelect({ repositories, value, onChange, disabled }: {
  repositories: ReturnType<typeof useCodingRepositories>;
  value: string;
  onChange: (key: string) => void;
  disabled: boolean;
}) {
  const { t } = useGlobalization();
  const choices = repositories.state === 'ready' ? repositories.data : [];
  return <>
    <SelectField label={t('Agent.Command.Product')} value={value} disabled={disabled || choices.length === 0}
      options={[{ value: '', label: t('Agent.Repository.Select') }, ...choices.map(repository => ({
        value: repository.productKeyName, label: repository.displayName,
      }))]} onChange={onChange} />
    {repositories.state === 'loading' && <StatusPanel kind="loading" />}
    {repositories.state === 'error' && <StatusPanel kind="error" error={repositories.error} retry={repositories.refresh} />}
    {repositories.state === 'ready' && choices.length === 0 && <p role="status">{t('Agent.Repository.NoEnabled')}</p>}
  </>;
}

