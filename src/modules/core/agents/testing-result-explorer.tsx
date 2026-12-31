import { useCallback, useMemo, useState } from 'react';
import { useSession } from '@/app/session';
import { useWorkspace } from '@/app/workspace';
import { useGlobalization } from '@/shared/globalization';
import { useResource } from '@/shared/resource';
import { DataTable, Pagination } from '@/shared/ui/data-table';
import { DefinitionList, PageGroup, StatusPanel } from '@/shared/ui/page';
import { Button, CheckField, Modal, SelectField } from '@/shared/ui/primitives';
import { agentState } from './agent-constants';
import { createRunHistoryLoader, getAgentCommand, getAgentTaskOverview, type AgentCommandDetail, type TestingResult } from './agent-command-api';
import { CodexActivity } from './codex-activity';

export function TestingSummary({ result }: { result: TestingResult }) {
  const { t } = useGlobalization();
  return <DefinitionList items={[
    [t('Testing.RunExisting'), t('Testing.' + result.existing)],
    [t('Testing.Generate'), t('Testing.' + result.generation)],
    [t('Testing.RunGenerated'), t('Testing.' + result.generated)],
    [t('Testing.Count'), String(result.testCount)],
    [t('Testing.Failed'), String(result.failedCount)],
    [t('Common.Status'), t('Agent.Task.Testing.' + result.outcome)],
  ]} />;
}

const originOrder = { Generated: 0, Modified: 1, Existing: 2 };
const statusOrder = { Failed: 0, Blocked: 1, NotExecuted: 2, Passed: 3 };

function TestGrid({ tests }: { tests: TestingResult['tests'] }) {
  const { t, number } = useGlobalization();
  const { preferences } = useWorkspace();
  const [group, setGroup] = useState('');
  const [suite, setSuite] = useState('');
  const [origin, setOrigin] = useState('');
  const [failed, setFailed] = useState(false);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<number>();
  const pageSize = Math.max(10, Math.min(60, preferences?.rowsPerPage ?? 20));
  const { tree, rows } = useMemo(() => {
    const tree = new Map<string, Map<string, number>>();
    const rows = tests.map((item, id) => {
      const suites = tree.get(item.group) ?? new Map<string, number>();
      suites.set(item.suite, (suites.get(item.suite) ?? 0) + 1);
      tree.set(item.group, suites);
      return { ...item, id };
    }).sort((a, b) => originOrder[a.origin] - originOrder[b.origin] ||
      statusOrder[a.status] - statusOrder[b.status] || a.name.localeCompare(b.name));
    return { tree, rows };
  }, [tests]);
  const filtered = rows.filter(row => (!group || row.group === group) && (!suite || row.suite === suite) &&
    (!origin || row.origin === origin) && (!failed || row.status === 'Failed'));
  const current = filtered.slice((page - 1) * pageSize, page * pageSize);
  const detail = current.find(row => row.id === selected);
  function changePage(value = 1) { setPage(value); setSelected(undefined); }
  function node(label: string, project = '', category = '') {
    const active = project === group && category === suite;
    return <Button variant={active ? 'primary' : 'ghost'} aria-pressed={active} className="h-auto max-w-full whitespace-normal break-all text-left"
      onClick={() => { setGroup(project); setSuite(category); changePage(); }}>{label}</Button>;
  }
  const pager = <Pagination page={page} pageSize={pageSize} total={filtered.length} onPage={changePage} />;
  return <div className="grid min-w-0 gap-3 lg:grid-cols-[14rem_minmax(0,1fr)]">
    <nav aria-label={t('Testing.Structure')} className="max-h-52 min-w-0 overflow-auto rounded border border-border p-2 lg:max-h-96">
      {node(t('Testing.All') + ' (' + tests.length + ')')}
      {[...tree].map(([project, suites]) => <details key={project} open={group === project || tree.size === 1}>
        <summary className="cursor-pointer break-all text-sm font-semibold">{project}</summary>
        <div className="grid justify-items-start pl-3">
          {node(t('Testing.All') + ' (' + [...suites.values()].reduce((sum, n) => sum + n, 0) + ')', project)}
          {[...suites].map(([name, count]) => <div key={name} className="min-w-0 max-w-full">
            {node(name + ' (' + count + ')', project, name)}
          </div>)}
        </div>
      </details>)}
    </nav>
    <div className="grid min-w-0 gap-2">
      <div className="flex flex-wrap items-end gap-3">
        <SelectField label={t('Testing.Origin')} value={origin} onChange={value => { setOrigin(value); changePage(); }}
          options={['', ...Object.keys(originOrder)].map(value => ({ value, label: value ? t('Testing.' + value) : t('Common.All') }))} />
        <CheckField label={t('Testing.FailedOnly')} value={failed} onChange={value => { setFailed(value); changePage(); }} />
      </div>
      {preferences?.gridPagerPosition !== 'Bottom' && pager}
      <DataTable label={t('Testing.Tests')} rows={current} rowId={row => row.id} selected={selected}
        onSelect={row => setSelected(row.id)} resizable columns={[
          { key: 'origin', title: t('Testing.Origin'), render: row => row.origin === 'Existing' ? t('Testing.Existing') :
            <span className="rounded border border-current px-1 text-primary">{t('Testing.' + row.origin)}</span> },
          { key: 'test', title: t('Testing.Name'), render: row => row.name },
          { key: 'state', title: t('Common.Status'), render: row => t('Testing.' + row.status) },
          { key: 'duration', title: t('Testing.Duration'), numeric: true,
            render: row => row.durationMs == null ? '—' : number.format(row.durationMs) },
        ]} />
      {preferences?.gridPagerPosition !== 'Top' && pager}
      {detail && <div className="whitespace-pre-wrap break-words text-sm">
        <strong>{detail.group} / {detail.suite} / {detail.name}</strong>
        <p>{detail.message}</p>
      </div>}
    </div>
  </div>;
}

function RunDetails({ detail }: { detail: AgentCommandDetail }) {
  const { t } = useGlobalization();
  const [tab, setTab] = useState('Summary');
  const result = detail.testingResult;
  const options = detail.testingOptions;
  const tabs = result ? ['Summary', 'Tests', 'Files', 'Findings', 'Report', 'Activity'] : ['Summary', 'Report', 'Activity'];
  return <div className="grid min-w-0 gap-3">
    <div className="flex flex-wrap gap-1">{tabs.map(name =>
      <Button key={name} aria-pressed={name === tab} variant={name === tab ? 'primary' : 'ghost'}
        onClick={() => setTab(name)}>{t('Testing.' + name)}</Button>)}</div>
    {tab === 'Summary' && <>
      <DefinitionList items={[
        [t('Agent.Execution.Run'), detail.run.runId],
        [t('Agent.Command.Product'), detail.run.productKeyName ?? '—'],
        [t('Agent.Command.Version'), detail.run.productVersion ?? '—'],
        [t('Agent.Task.TestRevision'), detail.baseRevision ?? '—'],
        [t('Agent.Execution.Revision'), result?.revision ?? '—'],
        [t('Testing.GeneratedRevision'), result?.generatedRevision ?? '—'],
        [t('Testing.Scope'), options?.executeExistingTests ? t('Testing.' + options.scope) : '—'],
      ]} />
      {result ? <TestingSummary result={result} /> : options && <p className="text-sm">
        {[options.executeExistingTests && t('Testing.RunExisting'), options.generateTests && t('Testing.Generate'),
          options.executeGeneratedTests && t('Testing.RunGenerated')].filter(Boolean).join(' · ')}
      </p>}
      {options?.additionalInstructions && <p className="whitespace-pre-wrap break-words">{options.additionalInstructions}</p>}
    </>}
    {tab === 'Tests' && result && <TestGrid tests={result.tests} />}
    {tab === 'Files' && result && <DataTable label={t('Testing.Files')} rows={result.files} rowId={file => file.path}
      columns={[{ key: 'file', title: t('Agent.Changes.File'), render: file => file.previousPath ? file.previousPath + ' → ' + file.path : file.path },
        { key: 'change', title: t('Agent.Changes.Type'), render: file => t('Agent.Changes.' + file.changeType) }]} />}
    {tab === 'Findings' && (result?.findings.length ? <ul className="list-disc break-words pl-5 text-sm">
      {result.findings.map((finding, index) => <li key={index}>{finding}</li>)}</ul> : <StatusPanel kind="empty" />)}
    {tab === 'Report' && <div className="whitespace-pre-wrap break-words text-sm">{result?.report ?? detail.answer ?? '—'}</div>}
    {tab === 'Activity' && <><CodexActivity detail={detail} />
      <DataTable label={t('Agent.Execution.History')} rows={detail.history} rowId={row => row.eventId ?? row.stateRevision}
        columns={[{ key: 'event', title: t('Testing.Activity'), render: row => row.eventType },
          { key: 'at', title: t('Agent.Execution.Accepted'), render: row => row.occurredAtUtc }]} /></>}
  </div>;
}

export function TestingResultExplorer({ taskId, initialRunId, onClose }: {
  taskId: string; initialRunId: string; onClose: () => void;
}) {
  const { t, date } = useGlobalization();
  const { http } = useSession();
  const [selected, setSelected] = useState(initialRunId);
  const history = useResource(useCallback(async (signal: AbortSignal) => {
    let cursor: string | undefined;
    const rows = [];
    do {
      const page = await getAgentTaskOverview(http, taskId, signal, cursor);
      rows.push(...(page.history ?? []).filter(run => run.codingStage === 'Testing' && run.state !== agentState.skipped));
      const next = page.history?.at(-1)?.runId;
      if (!page.hasOlderRuns || !next || (cursor && BigInt(next) >= BigInt(cursor))) break;
      cursor = next;
    } while (!signal.aborted);
    return rows;
  }, [http, taskId]));
  const selectedRun = useResource(useCallback(async (signal: AbortSignal) => {
    const item = await getAgentCommand(http, selected, signal, undefined, true);
    if (item.agentTaskId !== taskId || item.run.runId !== selected || item.run.codingStage !== 'Testing' || item.run.state === agentState.skipped) return null;
    if (item.historyCursor && (item.hasMoreEvents || BigInt(item.historyCursor.split(':')[1]) > BigInt(item.history.length))) {
      const complete = await createRunHistoryLoader(http, selected)(signal);
      if (complete.agentTaskId !== taskId || complete.resultId !== item.resultId) return null;
      return { ...item, history: complete.history };
    }
    return item;
  }, [http, taskId, selected]));
  return <Modal workspace title={t('Testing.Explorer')} onClose={onClose}>
    <div className="grid min-w-0 gap-3">
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => { history.refresh(); selectedRun.refresh(); }}>{t('Refresh', undefined, 'Core')}</Button>
        <Button onClick={onClose}>{t('Close', undefined, 'Core')}</Button>
      </div>
      {history.state === 'error' && <StatusPanel kind="error" error={history.error} retry={history.refresh} />}
      {history.state === 'ready' && <SelectField label={t('Testing.History')} value={selected} onChange={setSelected}
        options={history.data.map(run => ({ value: run.runId, label: '#' + run.runId + ' · ' + date(run.acceptedAtUtc) +
          ' · ' + t('Agent.Execution.State.' + run.state) }))} />}
      <PageGroup title={t('Agent.Execution.Run') + ' ' + selected}>
        {selectedRun.state === 'loading' ? <StatusPanel kind="loading" /> :
          selectedRun.state === 'error' ? <StatusPanel kind="error" error={selectedRun.error} retry={selectedRun.refresh} /> :
          selectedRun.data ? <RunDetails key={selected} detail={selectedRun.data} /> : <StatusPanel kind="missing" />}
      </PageGroup>
    </div>
  </Modal>;
}
