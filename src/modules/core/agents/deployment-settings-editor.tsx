import { useGlobalization } from '@/shared/globalization';
import { Button, CheckField, Field, FormGroup, SelectField, TextAreaField } from '@/shared/ui/primitives';
import { componentsOf, deploymentActions, emptyProfile, scriptActions, type Deployment, type Profile } from './deployment-settings';

function update<T>(items: T[], index: number, value: T) {
  return items.map((item, i) => i === index ? value : item);
}

function entry<T>(map: Record<string, T>, name: string, value?: T) {
  const next = { ...map };
  if (value === undefined || value === '') delete next[name];
  else next[name] = value;
  return next;
}

const project = { path: '', publish: true, order: 0 };
const lines = (value: string) => value ? value.split('\n') : [];

export function DeploymentSettings({ value, change, disabled, error }: {
  value: Deployment; change: (value: Deployment) => void; disabled: boolean; error?: string;
}) {
  const { t } = useGlobalization();
  const label = (name: string) => t('Agent.Deploy.' + name);
  const { definition: d, profiles } = value;
  const define = (patch: Partial<typeof d>) => change({ ...value, definition: { ...d, ...patch } });
  const setProfiles = (next: Profile[]) => change({ ...value, profiles: next });
  const names = Array.from(new Set(componentsOf(d).filter(Boolean)));
  const projects = (item: typeof d.serviceProjects[number], save: (next: typeof item) => void) => <>
    <Field label={label('Path')} value={item.path ?? ''} onChange={path => save({ ...item, path })} />
    <Field label={label('Entity')} value={item.entityPath ?? ''} onChange={path => save({ ...item, entityPath: path || null })} />
    <Field label={label('Order')} type="number" value={item.order} onChange={order => save({ ...item, order: Number(order) })} />
    <CheckField label={label('Publish')} value={item.publish} onChange={publish => save({ ...item, publish })} />
  </>;
  const grid = 'grid min-w-0 gap-3 sm:grid-cols-2';
  const summary = 'cursor-pointer py-2 font-medium break-all';
  return <fieldset className="grid min-w-0 gap-3" disabled={disabled}>
    <legend className="font-semibold">{label('Settings')}</legend>
    {error && <div role="alert" aria-invalid="true" tabIndex={-1} className="text-destructive">{error}</div>}
    <p className="text-sm">{label('Hint')}</p>
    <details>
      <summary className={summary}>{label('Definition')}</summary>
      <div className={grid}>
        <CheckField label="DCPCoreXWeb" value={d.staticWeb} onChange={staticWeb => define({ staticWeb })} />
        <Field label={label('Version')} value={d.configurationVersion ?? ''}
          onChange={text => define({ configurationVersion: text || null })} />
        <Field label={label('Runtime')} value={d.dotNet.runtimeIdentifier ?? ''}
          onChange={text => define({ dotNet: { ...d.dotNet, runtimeIdentifier: text || null } })} />
        <SelectField label={label('SelfContained')} value={String(d.dotNet.selfContained ?? '')}
          options={['', 'true', 'false'].map(v => ({ value: v, label: label(v || 'Default') }))}
          onChange={v => define({ dotNet: { ...d.dotNet, selfContained: v === '' ? null : v === 'true' } })} />
        <CheckField label={label('NoRestore')} value={d.dotNet.noRestore}
          onChange={noRestore => define({ dotNet: { ...d.dotNet, noRestore } })} />
      </div>
      {(['windowsFormApplication', 'blazorWebApplication'] as const).map(key => <div key={key} className={grid}>
        <CheckField label={label(key)} value={!!d[key]} onChange={on => define({ [key]: on ? project : null })} />
        {d[key] && projects(d[key], next => define({ [key]: next }))}
      </div>)}
      {d.serviceProjects.map((service, i) => <FormGroup key={i} title={label('Service') + ' ' + (i + 1)}>
        {projects(service, next => define({ serviceProjects: update(d.serviceProjects, i, next) }))}
        <Button onClick={() => define({ serviceProjects: d.serviceProjects.filter((_, j) => j !== i) })}>{label('Remove')}</Button>
      </FormGroup>)}
      <Button onClick={() => define({ serviceProjects: [...d.serviceProjects, project] })}>{label('AddService')}</Button>
      {Array.from(new Set([...names, ...Object.keys(d.dependencies), ...Object.keys(d.componentVersions),
        ...Object.keys(d.migrationDomains)])).map(name => <FormGroup key={name} title={name}>
        <Field label={label('ComponentVersion')} value={d.componentVersions[name] ?? ''}
          onChange={v => define({ componentVersions: entry(d.componentVersions, name, v) })} />
        {(['dependencies', 'migrationDomains'] as const).map(key => <TextAreaField key={key} rows={2}
          label={label(key)} value={d[key][name]?.join('\n') ?? ''}
          onChange={v => define({ [key]: entry(d[key], name, v ? lines(v) : undefined) })} />)}
      </FormGroup>)}
      {d.scripts.map((script, i) => {
        const save = (patch: Partial<typeof script>) => define({ scripts: update(d.scripts, i, { ...script, ...patch }) });
        return <FormGroup key={i} title={label('Script') + ' ' + (i + 1)}>
          <SelectField label={label('Action')} value={scriptActions.includes(script.action) ? script.action : ''}
            onChange={action => save({ action })} error={scriptActions.includes(script.action) ? undefined : label('InvalidScript')}
            options={[{ value: '', label: '—' }, ...scriptActions.map(v => ({ value: v, label: label(v) }))]} />
          <SelectField label={label('Timing')} value={script.timing} onChange={timing => save({ timing })}
            options={['BEFORE', 'AFTER'].map(v => ({ value: v, label: label(v) }))} />
          {(['path', 'workingDirectory', 'sha256'] as const).map(key =>
            <Field key={key} label={label(key)} value={script[key]} onChange={v => save({ [key]: v })} />)}
          <TextAreaField label={label('Arguments')} value={script.arguments.join('\n')} onChange={v => save({ arguments: lines(v) })} />
          <Button onClick={() => define({ scripts: d.scripts.filter((_, j) => j !== i) })}>{label('Remove')}</Button>
        </FormGroup>;
      })}
      <Button onClick={() => define({ scripts: [...d.scripts, { action: 'INSTALL', timing: 'BEFORE', path: '',
        workingDirectory: '', sha256: '', arguments: [] }] })}>{label('AddScript')}</Button>
    </details>
    {profiles.map((profile, index) => {
      const { target, actions, components } = profile;
      const patch = (fields: Partial<Profile>) => setProfiles(update(profiles, index, { ...profile, ...fields }));
      const set = (fields: Partial<Profile['target']>) => patch({ target: { ...target, ...fields } });
      const migration = target.migration;
      const local = target.windowsLocalConfiguration;
      const maps = ['destinations', 'sourceReleases', 'installedReleases', 'serviceNames'] as const;
      const all = new Set([...names, ...components, ...maps.flatMap(key => Object.keys(target[key])), ...Object.keys(target.serviceProfiles)]);
      return <FormGroup key={index} title={label('Profile') + ' ' + (index + 1)}>
        <Field label={label('Name')} value={target.name} onChange={name => set({ name })} />
        <Field label={label('Environment')} value={target.environment} onChange={environment => set({ environment })} />
        <Field label={label('PublishPath')} value={target.publishPath ?? ''} onChange={v => set({ publishPath: v || null })} />
        <Field label={label('Timeout')} type="number" min={1} value={target.timeoutSeconds ?? ''}
          onChange={v => set({ timeoutSeconds: v ? Number(v) : null })} />
        <Field label={label('Credential')} autoComplete="off" value={target.credentialReference ?? ''}
          onChange={v => set({ credentialReference: v || null })} />
        <div className="col-span-full grid min-w-0 gap-2 break-words">
          <ol className="list-inside list-decimal">{actions.map((action, i) => <li key={i}>
            {label(action)} <Button variant="ghost" aria-label={label('Remove') + ' ' + label(action)}
              onClick={() => patch({ actions: actions.filter((_, j) => j !== i) })}>{label('Remove')}</Button>
          </li>)}</ol>
          <SelectField label={label('AddAction')} value="" options={[{ value: '', label: '—' },
            ...deploymentActions.filter(a => !actions.includes(a)).map(a => ({ value: a, label: label(a) }))]}
            onChange={a => { if (a) patch({ actions: [...actions, a] }); }} />
          {!all.size && <p>{label('NoComponents')}</p>}
          {Array.from(all).map(name => {
            const service = target.serviceProfiles[name];
            return <div key={name}>
              <CheckField label={name} value={components.includes(name)}
                onChange={on => patch({ components: on ? [...components, name] : components.filter(n => n !== name) })} />
              <details>
                <summary className={summary}>{name} · {label('Paths')}</summary>
                <div className={grid}>
                  {maps.map(key => <Field key={key} label={label(key)} value={target[key][name] ?? ''}
                    onChange={v => set({ [key]: entry(target[key], name, v) })} />)}
                  <CheckField label={label('ServiceOptions')} value={!!service}
                    onChange={on => set({ serviceProfiles: entry(target.serviceProfiles, name, on ? { updateExisting: false } : undefined) })} />
                  {service && <>
                    {(['readinessUrl', 'executable', 'identity', 'startup'] as const).map(key => <Field key={key}
                      label={label(key === 'readinessUrl' && actions.includes('REGISTER') ? 'OptionalReadiness' : key)}
                      value={service[key] ?? ''} onChange={v =>
                        set({ serviceProfiles: entry(target.serviceProfiles, name, { ...service, [key]: v || null }) })} />)}
                    <CheckField label={label('UpdateExisting')} value={service.updateExisting} onChange={updateExisting =>
                      set({ serviceProfiles: entry(target.serviceProfiles, name, { ...service, updateExisting }) })} />
                  </>}
                </div>
              </details>
            </div>;
          })}
          <CheckField label={label('Migration')} value={!!migration} onChange={on => set({ migration: on ?
            { executable: '', provider: 'PostgreSQL', host: '', port: 5432, database: '', applyAuthorized: false } : null })} />
          {migration && <div className={grid}>
            {(['executable', 'host', 'database'] as const).map(key => <Field key={key} label={label(key)}
              value={migration[key]} onChange={v => set({ migration: { ...migration, [key]: v } })} />)}
            <Field label={label('Port')} type="number" min={1} max={65535} value={migration.port}
              onChange={v => set({ migration: { ...migration, port: Number(v) } })} />
            <CheckField label={label('Apply')} value={migration.applyAuthorized}
              onChange={applyAuthorized => set({ migration: { ...migration, applyAuthorized } })} />
          </div>}
          {(local || actions.includes('COPYWINDOWSLOCAL')) && <details><summary className={summary}>Windows</summary>
            {(['windowsFormApplication', 'blazorWebApplication', 'services'] as const).map(key =>
              <Field key={key} label={label(key)} value={local?.[key]?.path ?? ''}
                onChange={path => set({ windowsLocalConfiguration: { ...local, [key]: path ? { path } : null } })} />)}
          </details>}
          <Button variant="destructive" onClick={() => setProfiles(profiles.filter((_, j) => j !== index))}>
            {label('RemoveProfile')}
          </Button>
        </div>
      </FormGroup>;
    })}
    <Button onClick={() => setProfiles([...profiles, emptyProfile()])}>{label('AddProfile')}</Button>
  </fieldset>;
}
