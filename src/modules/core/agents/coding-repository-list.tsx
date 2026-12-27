import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useWorkspace } from '@/app/workspace';
import { useGlobalization } from '@/shared/globalization';
import { DataTable, ListPage, Pagination } from '@/shared/ui/data-table';
import { Page, StatusPanel } from '@/shared/ui/page';
import { Field, SelectField, WorkspaceIcon } from '@/shared/ui/primitives';
import { Toolbar } from '@/shared/ui/toolbar';
import { CodingRepositoryEdit } from './coding-repository-edit';
import { repositoryActions, repositoryPages, useCodingRepositories, type CodingRepository } from './coding-repository-api';

export function CodingRepositoryList() {
  const { t } = useGlobalization();
  const workspace = useWorkspace();
  const navigate = useNavigate();
  const repositories = useCodingRepositories(false);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [selected, select] = useState<number>();
  const [editor, setEditor] = useState<CodingRepository | 'new'>();
  const pageSize = Math.min(60, Math.max(10, workspace.preferences?.rowsPerPage ?? 20));
  const search = query.trim().toLocaleLowerCase();
  const rows = repositories.state === 'ready' ? repositories.data.filter(row =>
    (!status || row.isActive === (status === 'active')) &&
    (row.displayName.toLocaleLowerCase().includes(search) || row.productKeyName.toLocaleLowerCase().includes(search))) : [];
  const currentPage = Math.min(page, Math.max(1, Math.ceil(rows.length / pageSize)));
  const pageRows = rows.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const selectedRow = pageRows.find(row => row.id === selected);
  const allow = (action: string) => workspace.canPage(repositoryPages.editor) && workspace.canAction(repositoryPages.list, action);
  const title = t('Agent.Repository.List');
  const columns = [
    { key: 'key', title: t('Agent.Repository.Key'), render: (row: CodingRepository) => row.productKeyName },
    { key: 'name', title: t('Agent.Repository.Name'), render: (row: CodingRepository) => row.displayName },
    { key: 'deployment', title: t('Agent.Task.Stage.Deployment'), render: (row: CodingRepository) =>
      t(row.deployment?.profiles.length ? 'Agent.Deploy.Configured' : 'Agent.Deploy.NotConfigured') },
    { key: 'status', title: t('Common.Status'), render: (row: CodingRepository) =>
      t(row.isActive ? 'Common.Active' : 'Agent.Repository.Disabled') },
  ];
  const pager = <Pagination page={currentPage} pageSize={pageSize} total={rows.length}
    onPage={next => { setPage(next); select(undefined); }} />;
  const position = workspace.preferences?.gridPagerPosition;

  return <Page id="CodingRepositoryList" title={title}>
    <ListPage resultsTitle={title} query={<div className="grid gap-2 sm:grid-cols-2">
      <Field label={t('Agent.Repository.Search')} value={query}
        onChange={value => { setQuery(value); setPage(1); select(undefined); }} />
      <SelectField label={t('Common.Status')} value={status}
        options={[{ value: '', label: t('Agent.Repository.All') }, { value: 'active', label: t('Common.Active') },
          { value: 'disabled', label: t('Agent.Repository.Disabled') }]}
        onChange={value => { setStatus(value); setPage(1); select(undefined); }} />
    </div>} tools={<Toolbar operation="CodingRepositoryList" actions={[
      { key: 'new', label: t('New', undefined, 'Core'), icon: <WorkspaceIcon name="add" />,
        allowed: allow(repositoryActions.new), run: () => setEditor('new') },
      { key: 'edit', label: t('Edit', undefined, 'Core'), icon: <WorkspaceIcon name="edit" />,
        allowed: allow(repositoryActions.edit), enabled: !!selectedRow, run: () => setEditor(selectedRow) },
      { key: 'refresh', label: t('Refresh', undefined, 'Core'), icon: <WorkspaceIcon name="refresh" />,
        run: () => { select(undefined); repositories.refresh(); } },
      { key: 'close', label: t('Close', undefined, 'Core'), icon: <WorkspaceIcon name="close" />, run: () => navigate('/index') },
    ]} />}>
      {repositories.state === 'loading' && <StatusPanel kind="loading" />}
      {repositories.state === 'error' && <StatusPanel kind="error" error={repositories.error} retry={repositories.refresh} />}
      {repositories.state === 'ready' && <>
        {(position === 'Top' || position === 'TopAndBottom') && pager}
        <DataTable label={title} columns={columns} rows={pageRows} rowId={row => row.id} selected={selected}
          onSelect={row => select(row.id)} resizable />
        {position !== 'Top' && pager}
      </>}
    </ListPage>
    {editor && <CodingRepositoryEdit repository={editor === 'new' ? undefined : editor} onClose={() => setEditor(undefined)}
      onSaved={() => { setEditor(undefined); select(undefined); repositories.refresh(); }} />}
  </Page>;
}

