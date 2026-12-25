import { useState } from 'react';
import { useGlobalization } from '@/shared/globalization';
import { DefinitionList } from '@/shared/ui/page';
import { Button, CheckField, FormGroup, Modal, SelectField, TextAreaField } from '@/shared/ui/primitives';
import type { AgentCommandDetail, TestingOptions } from './agent-command-api';

export function StartTesting({ development, revision, generated, canGenerate, pending, current, onClose, onSubmit }: {
  development: AgentCommandDetail; revision: string; generated?: string | null; canGenerate: boolean;
  pending: boolean; current: boolean; onClose: () => void; onSubmit: (options: TestingOptions) => void;
}) {
  const { t } = useGlobalization();
  const [existing, setExisting] = useState(true);
  const [all, setAll] = useState(false);
  const [generate, setGenerate] = useState(false);
  const [execute, setExecute] = useState(false);
  const [instructions, setInstructions] = useState('');
  const valid = current && !pending && (existing || generate || execute) && (!generate || canGenerate) &&
    (!execute || generate || !!generated);
  return <Modal title={t('Agent.Task.StartTesting')} workspace onClose={onClose}>
    <form className="grid min-w-0 gap-3" onSubmit={event => {
      event.preventDefault();
      if (valid) onSubmit({ executeExistingTests: existing, scope: existing && all ? 'All' : 'Relevant',
        generateTests: generate, executeGeneratedTests: execute, additionalInstructions: instructions.trim() || undefined });
    }}>
      <DefinitionList items={[
        [t('Agent.Command.Product'), development.run.productKeyName],
        [t('Agent.Command.Version'), development.run.productVersion],
        [t('Agent.Task.TestRevision'), revision],
        ...(generated ? [[t('Testing.GeneratedRevision'), generated] as [string, string]] : []),
      ]} />
      <FormGroup title={t('Testing.Existing')}>
        <CheckField label={t('Testing.RunExisting')} value={existing} disabled={pending} onChange={setExisting} />
        {existing && <SelectField label={t('Testing.Scope')} disabled={pending} value={all ? 'All' : 'Relevant'}
          onChange={value => setAll(value === 'All')} options={['Relevant', 'All'].map(value => ({ value, label: t('Testing.' + value) }))} />}
      </FormGroup>
      <FormGroup title={t('Testing.New')}>
        <CheckField label={t('Testing.Generate')} value={generate} disabled={pending || !canGenerate}
          onChange={value => { setGenerate(value); setExecute(value); }} />
        <CheckField label={t('Testing.RunGenerated')} value={execute} disabled={pending || (!generate && !generated)} onChange={setExecute} />
        {!canGenerate && <p className="text-sm sm:col-span-2">{t('Testing.NoRoots')}</p>}
        {generate && generated && <p className="text-sm sm:col-span-2">{t('Testing.Replace')}</p>}
        {(generate || generated) && !execute && <p className="text-sm sm:col-span-2">{t('Testing.ExecutionRequired')}</p>}
      </FormGroup>
      <TextAreaField label={t('Testing.Instructions')} rows={3} maxLength={1000} value={instructions}
        readOnly={pending} onChange={setInstructions} />
      {!current && <p role="alert">{t('Agent.Task.Outdated')}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="submit" variant="primary" disabled={!valid}>{t('Agent.Task.StartTesting')}</Button>
        <Button type="button" disabled={pending} onClick={onClose}>{t('Cancel', undefined, 'Core')}</Button>
      </div>
    </form>
  </Modal>;
}
