import { useCallback, useState } from 'react';
import { useSession } from '@/app/session';
import { useWorkspace } from '@/app/workspace';
import { useGlobalization } from '@/shared/globalization';
import { useResource } from '@/shared/resource';
import { PageGroup, StatusPanel } from '@/shared/ui/page';
import { Button, Field, SelectField } from '@/shared/ui/primitives';
import { agentRunPageSize, getAgentCommand, listAgentCommands, type CodingContext } from './agent-command-api';
import { agentCommand, agentRole, agentState, stageNames } from './agent-constants';
import { agentPages } from './agent-permissions';

import { CodingRepositorySelect } from './coding-repository-select';
import type { useCodingRepositories } from './coding-repository-api';

const previousRole: Record<string, string> = {
  [agentRole.architect]: agentRole.analyst, [agentRole.developer]: agentRole.architect, [agentRole.tester]: agentRole.developer,
};

function safeKey(value: string) {
  return /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,49}$/.test(value) && !value.includes('..') &&
    !value.endsWith('.') && !value.toLowerCase().endsWith('.lock');
}

export function validCodingContext(context: CodingContext) {
  return safeKey(context.productKeyName) && safeKey(context.productVersion) &&
    (!context.predecessorRunId || !!context.predecessorResultId);
}

type Props = { context: CodingContext; disabled: boolean; onChange: (context: CodingContext) => void };

export function CodingCommandProperties({ agent, context, disabled, onChange, repositories }: Props & {
  agent: string; repositories: ReturnType<typeof useCodingRepositories>;
}) {
  const { t } = useGlobalization();
  const { canPage } = useWorkspace();
  const locked = disabled || !!context.predecessorRunId;
  const source = previousRole[agent];
  const error = (value: string) => safeKey(value) ? undefined : t('Agent.Command.Invalid');
  return <PageGroup title={t('Agent.Command.Coding')}>
    <div className="grid min-w-0 gap-3 sm:grid-cols-2">
      <CodingRepositorySelect repositories={repositories} value={context.productKeyName}
        disabled={locked} onChange={productKeyName => onChange({ ...context, productKeyName })} />
      <Field label={t('Agent.Command.Version')} value={context.productVersion} maxLength={50} required
        error={error(context.productVersion)} disabled={locked} onChange={productVersion => onChange({ ...context, productVersion })} />
      {source && canPage(agentPages.list) && canPage(agentPages.detail) &&
        <PredecessorPicker key={source} role={source} context={context} disabled={disabled} onChange={onChange} />}
    </div>
  </PageGroup>;
}

function PredecessorPicker({ role, context, disabled, onChange }: Props & { role: string }) {
  const { http } = useSession();
  const { t, date } = useGlobalization();
  const [cursors, setCursors] = useState<string[]>([]);
  const cursor = cursors.at(-1);
  const selected = context.predecessorRunId;
  const load = useCallback((signal: AbortSignal) => selected ? Promise.resolve([]) :
    listAgentCommands(http, cursor, signal), [http, cursor, selected]);
  const page = useResource(load);
  const loadDetail = useCallback((signal: AbortSignal) => selected && !context.predecessorResultId
    ? getAgentCommand(http, selected, signal) : Promise.resolve(undefined), [http, selected, context.predecessorResultId]);
  const detail = useResource(loadDetail);
  const data = detail.state === 'ready' ? detail.data : undefined;
  const run = data?.run;

  function removePredecessor() {
    onChange({ ...context, agentTaskId: undefined, predecessorReviewId: undefined, baseRevision: undefined, predecessorRunId: undefined, predecessorResultId: undefined });
  }

  if (selected) {
    const usable = run?.runId === selected && run.state === agentState.completed && run.codingStage === stageNames[role as keyof typeof stageNames] &&
      run.agentTaskType === agentCommand.coding && run.productKeyName === context.productKeyName &&
      run.productVersion === context.productVersion && run.agentTaskId === context.agentTaskId && data?.answer &&
      !data.outdated && data.stageReview?.approved && data.resultId;
    const baseRevision = role === agentRole.developer ? data?.resultRevision : data?.baseRevision;
    return <div className="grid min-w-0 gap-2 text-sm">
      <span>{t('Agent.Command.Predecessor')} · {t('Agent.Command.' + role)} #{selected}</span>
      {!context.predecessorResultId && (detail.state === 'loading' ? <StatusPanel kind="loading" />
        : detail.state === 'error' ? <StatusPanel kind="error" error={detail.error} retry={detail.refresh} />
        : usable && baseRevision ? <Button type="button" onClick={() => onChange({ ...context, predecessorResultId: usable,
          predecessorReviewId: data?.stageReview?.reviewId, baseRevision })}>
          {t('Agent.Command.UseResult')}</Button>
        : <p role="alert">{t('Agent.Command.InvalidSource')}</p>)}
      <Button type="button" disabled={disabled} onClick={removePredecessor}>
        {t('Agent.Command.Remove')}
      </Button>
    </div>;
  }
  if (page.state === 'error') return <StatusPanel kind="error" error={page.error} retry={page.refresh} />;
  const rows = page.state === 'ready' ? page.data : [];
  const matches = rows.filter(run => run.agentTaskType === agentCommand.coding && run.codingStage === stageNames[role as keyof typeof stageNames] &&
    run.state === agentState.completed &&
    run.productKeyName === context.productKeyName && run.productVersion === context.productVersion &&
    run.agentTaskId && (!context.agentTaskId || context.agentTaskId === run.agentTaskId));

  function selectPredecessor(id: string) {
    const source = matches.find(run => run.runId === id);
    if (source?.agentTaskId) onChange({ ...context, agentTaskId: source.agentTaskId, predecessorRunId: id });
  }

  return <div className="grid min-w-0 gap-2">
    <SelectField label={t('Agent.Command.Predecessor') + ' · ' + t('Agent.Command.' + role)} value=""
      disabled={disabled || !matches.length} options={[{ value: '', label: t('Agent.Command.Choose') },
        ...matches.map(run => ({
          value: run.runId, label: '#' + run.runId + ' · ' + run.agentTaskId + ' · ' + date(run.completedAtUtc),
        }))]}
      onChange={selectPredecessor} />
    {!matches.length && page.state === 'ready' && <p className="text-sm text-muted-foreground">{t('Agent.Command.Unavailable')}</p>}
    <div className="flex flex-wrap gap-2">
      {cursor && <Button type="button" disabled={disabled} onClick={() => setCursors(cursors.slice(0, -1))}>{t('Agent.Execution.Previous')}</Button>}
      {rows.length === agentRunPageSize && <Button type="button" disabled={disabled}
        onClick={() => setCursors([...cursors, rows[rows.length - 1].runId])}>{t('Agent.Execution.Next')}</Button>}
    </div>
  </div>;
}
