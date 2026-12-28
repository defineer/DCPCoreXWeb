import { z } from 'zod';

const text = z.string().nullish();
const flag = z.boolean().default(false);
const strings = z.array(z.string());
const paths = z.record(z.string(), z.string()).default({});
const project = z.object({ path: text, entityPath: text, order: z.number().int().default(0), publish: flag });
const copy = z.object({ path: text }).nullish();
const definition = z.object({
  staticWeb: flag, configurationVersion: text,
  dotNet: z.object({ runtimeIdentifier: text, selfContained: z.boolean().nullish(), noRestore: flag })
    .default({ noRestore: false }),
  windowsFormApplication: project.nullish(), blazorWebApplication: project.nullish(),
  serviceProjects: z.array(project),
  dependencies: z.record(z.string(), strings).default({}),
  migrationDomains: z.record(z.string(), strings).default({}), componentVersions: paths,
  scripts: z.array(z.object({
    action: z.string(), timing: z.string(), path: z.string(), sha256: z.string(), workingDirectory: z.string(),
    arguments: strings.default([]),
  })).default([]),
});
const service = z.object({ readinessUrl: text, executable: text, identity: text, startup: text, updateExisting: flag });
const profile = z.object({
  actions: strings, components: strings,
  target: z.object({
    name: z.string(), environment: z.string(), publishPath: text, timeoutSeconds: z.number().int().nullish(),
    credentialReference: text, sourceReleases: paths, installedReleases: paths, destinations: paths, serviceNames: paths,
    serviceProfiles: z.record(z.string(), service).default({}),
    migration: z.object({ executable: z.string(), provider: z.string(), host: z.string(), port: z.number().int(),
      database: z.string(), applyAuthorized: flag }).nullish(),
    windowsLocalConfiguration: z.object({ windowsFormApplication: copy, blazorWebApplication: copy, services: copy }).nullish(),
  }),
});

export const deploymentSchema = z.object({ definition, profiles: z.array(profile) });
export type Deployment = z.infer<typeof deploymentSchema>;
export type Profile = Deployment['profiles'][number];
export const scriptActions = ['INSTALL', 'VERIFY'];
export const deploymentActions = ['VALIDATE', 'PUBLISH', 'ASSEMBLE', 'VERIFY', 'BACKUP', 'STOP', 'INSTALL',
  'COPYWINDOWSLOCAL', 'INSPECT', 'MIGRATE', 'REGISTER', 'START', 'RESTART'];

export function componentsOf(definition: Deployment['definition']) {
  return [
    ...(definition.staticWeb ? ['DCPCoreXWeb'] : []),
    ...(definition.windowsFormApplication ? ['WindowsFormApplication'] : []),
    ...(definition.blazorWebApplication ? ['BlazorWebApplication'] : []),
    ...definition.serviceProjects.map(service => service.path?.split(/[\\/]/).at(-1) ?? ''),
  ];
}


export function identifier(value: string) {
  return /^[A-Za-z0-9_.-]{1,128}$/.test(value) && !value.endsWith('.');
}

export function deploymentError({ definition: d, profiles }: Deployment) {
  if (!profiles.length) return;
  const names = componentsOf(d);
  const unique = (values: string[]) => new Set(values.map(v => v.toLowerCase())).size === values.length;
  const known = (name: string) => names.includes(name);
  if (!names.length || !names.every(identifier) || !unique(names) ||
    [d.windowsFormApplication, d.blazorWebApplication, ...d.serviceProjects].some(p => p && !p.path?.trim()))
    return 'InvalidProjects';
  if ([d.dependencies, d.componentVersions, d.migrationDomains].some(map => !Object.keys(map).every(known)) ||
      Object.values(d.dependencies).some(deps => !deps.every(known)) ||
      Object.values(d.migrationDomains).some(domains => !domains.every(identifier))) return 'References';
  if (d.scripts.some(s => !scriptActions.includes(s.action) || !s.path.trim() || !s.workingDirectory.trim() || !/^[0-9a-f]{64}$/i.test(s.sha256) ||
      s.arguments.some(a => !a.trim()))) return 'InvalidScript';
  if (!unique(profiles.map(p => p.target.name))) return 'Duplicate';
  for (const { target: t, actions, components } of profiles) {
    if (!identifier(t.name) || !identifier(t.environment)) return 'InvalidName';
    if (!components.length || !unique(components) || !components.every(known) ||
      [t.sourceReleases, t.installedReleases, t.destinations, t.serviceNames, t.serviceProfiles]
        .some(map => !Object.keys(map).every(known))) return 'References';
    const has = (...choices: string[]) => choices.some(action => actions.includes(action));
    if (!actions.length || !unique(actions) || !actions.every(a => deploymentActions.includes(a)) ||
      (actions.length > 1 && has('RESTART', 'INSPECT'))) return 'InvalidActions';
    if (has('PUBLISH') && components.includes('DCPCoreXWeb') && components.length !== 1) return 'InvalidActions';
    if (has('ASSEMBLE') && (!d.configurationVersion || !components.includes('DCPCoreXWeb') ||
      components.length < 2 || !components.every(name => t.sourceReleases[name]))) return 'Sources';
    if (has('PUBLISH', 'ASSEMBLE', 'VERIFY', 'INSTALL', 'COPYWINDOWSLOCAL') && !t.publishPath?.trim())
      return 'MissingPublish';
    for (const name of components) {
      const local = t.windowsLocalConfiguration;
      const root = name === 'WindowsFormApplication' ? local?.windowsFormApplication :
        name === 'BlazorWebApplication' ? local?.blazorWebApplication : name === 'DCPCoreXWeb' ? null : local?.services;
      if (has('BACKUP', 'INSTALL', 'COPYWINDOWSLOCAL', 'REGISTER') &&
        !t.destinations[name]?.trim() && !root?.path?.trim()) return 'MissingDestination';
      const service = t.serviceProfiles[name];
      if (has('REGISTER', 'STOP', 'START', 'RESTART') &&
        (!d.serviceProjects.some(project => project.path?.split(/[\\/]/).at(-1) === name) ||
          !identifier(t.serviceNames[name] ?? '') || t.serviceNames[name].startsWith('-'))) return 'MissingService';
      if (has('REGISTER') && (!service?.executable || !service.identity ||
        !['Automatic', 'Manual'].includes(service.startup ?? '') || !t.timeoutSeconds)) return 'MissingRegistration';
      if ((has('RESTART') || (has('START') && !has('REGISTER') && Object.keys(t.serviceProfiles).length)) &&
        (!service?.readinessUrl || !t.timeoutSeconds)) return 'MissingReadiness';
      if (has('MIGRATE', 'INSPECT') && d.migrationDomains[name]?.length && !t.migration) return 'InvalidMigration';
    }
    const m = t.migration;
    if (m && (!m.host || !m.executable || !identifier(m.database) || m.port < 1 || m.port > 65535 ||
      !has('MIGRATE', 'INSPECT', 'START', 'RESTART') || m.applyAuthorized !== has('MIGRATE'))) return 'InvalidMigration';
  }
}

export const emptyDeployment = (): Deployment => deploymentSchema.parse({ definition: { serviceProjects: [] }, profiles: [] });
export const emptyProfile = (): Profile => profile.parse({ actions: [], components: [], target: { name: '', environment: '' } });
