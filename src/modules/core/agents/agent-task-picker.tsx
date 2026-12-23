import { useCallback, useState } from 'react';
import { useSession } from '@/app/session';
import { useGlobalization } from '@/shared/globalization';
import { useResource } from '@/shared/resource';
import { DataTable } from '@/shared/ui/data-table';
import { StatusPanel } from '@/shared/ui/page';
import { Button, Field, Modal } from '@/shared/ui/primitives';
import { agentTaskPageSize, searchAgentTasks, type AgentTask } from './agent-command-api';

export function AgentTaskPicker({ onSelect, onClose }: {
  onSelect: (taskId: string) => void; onClose: () => void;
}) {
  const { http } = useSession();
  const { t } = useGlobalization();
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [cursors, setCursors] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState<string>();
  const cursor = cursors.at(-1);
  const load = useCallback((signal: AbortSignal) => searchAgentTasks(http, search, cursor, signal), [http, search, cursor]);
  const result = useResource(load);
  const tasks = result.state === 'ready' ? result.data.slice(0, agentTaskPageSize) : [];
  const selected = tasks.find(task => task.agentTaskId === selectedId);
  const hasNext = result.state === 'ready' && result.data.length > agentTaskPageSize;
  const columns = [
    { key: 'request', title: t('Agent.Task.OriginalRequest'), render: (task: AgentTask) =>
      <span className="whitespace-normal break-words">{task.originalRequest}</span> },
    { key: 'product', title: t('Agent.Command.Product'), render: (task: AgentTask) => task.productKeyName },
    { key: 'version', title: t('Agent.Command.Version'), render: (task: AgentTask) => task.productVersion },
    { key: 'id', title: t('Agent.Task.Id'), render: (task: AgentTask) => task.agentTaskId },
  ];
  const title = t('Agent.Task.Select');
  return <Modal title={title} workspace onClose={onClose}>
    <div className="grid min-w-0 gap-3">
      <form className="grid min-w-0 items-end gap-2 sm:grid-cols-[minmax(0,1fr)_auto]" onSubmit={event => {
        event.preventDefault();
        const term = query.trim();
        setSelectedId(undefined);
        setCursors([]);
        setSearch(term);
        if (term === search && !cursor) result.refresh();
      }}>
        <Field label={t('Agent.Task.Search')} value={query} maxLength={120} onChange={setQuery} />
        <Button type="submit">{t('Search', undefined, 'Core')}</Button>
      </form>
      {result.state === 'loading' && <StatusPanel kind="loading" />}
      {result.state === 'error' && <StatusPanel kind="error" error={result.error} retry={result.refresh} />}
      {result.state === 'ready' && (tasks.length
        ? <DataTable label={title} rows={tasks} columns={columns} rowId={task => task.agentTaskId}
          selected={selectedId} onSelect={task => setSelectedId(task.agentTaskId)} />
        : <p role="status">{t('Agent.Task.NoMatches')}</p>)}
      <div className="flex flex-wrap gap-2">
        {cursors.length > 0 && <Button disabled={result.state === 'loading'} onClick={() => {
          setSelectedId(undefined);
          setCursors(previous => previous.slice(0, -1));
        }}>{t('Agent.Execution.Previous')}</Button>}
        {hasNext && <Button onClick={() => {
          const next = tasks.at(-1)?.agentTaskId;
          if (!next) return;
          setSelectedId(undefined);
          setCursors(previous => [...previous, next]);
        }}>{t('Agent.Execution.Next')}</Button>}
        <Button variant="primary" disabled={!selected} onClick={() => {
          if (selected) onSelect(selected.agentTaskId);
        }}>{t('Agent.Task.Open')}</Button>
        <Button onClick={onClose}>{t('Close', undefined, 'Core')}</Button>
      </div>
    </div>
  </Modal>;
}
