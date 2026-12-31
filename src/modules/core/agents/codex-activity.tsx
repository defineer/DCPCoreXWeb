import { useGlobalization } from '@/shared/globalization';
import type { AgentCommandDetail, AgentRunHistory } from './agent-command-api';
import { agentCommand, agentState, codingProgressEvent } from './agent-constants';

const milestones = new Set([
  'DeploymentAuthorized', 'PreparingWorkspace', 'ProviderStarting', 'ReviewingChanges', 'CodexTurnStarted', 'CodexPlanUpdated',
  'CodexChecking', 'CodexInspecting', 'CodexWorking', 'CodexProgress', 'CodexRetrying', 'CodexActivityLimited',
]);
const errors = new Set(['CodexAdditionalFailure', 'CodexTurnError', 'CodexProviderError', 'CodexIdleTimeout', 'CodexMissingAnswer']);
const plan = /^CodexPlan\.[1-6]\.(0|[1-9][0-9]?)\.([1-9][0-9]?)$/;
function planCounts(code: string) {
  const match = plan.exec(code);
  return match && Number(match[1]) <= Number(match[2]) ? { done: match[1], total: match[2] } : undefined;
}
const action = /^Codex(Command|FileChange|Tool)(Started|Completed|Failed|Declined|Unconfirmed)\.([1-9]|1[0-2])$/;
type Translate = ReturnType<typeof useGlobalization>['t'];

// History is newest first. Keep the latest status of each action, including after a cursor reset.
export function activityRows(detail: AgentCommandDetail) {
  const seen = new Set<string>();
  const rows: { event: AgentRunHistory; name: string; ordinal?: string; status?: string; error: boolean }[] = [];
  for (const event of detail.history) {
    const code = event.reasonCode;
    if (event.eventType !== codingProgressEvent || !code) continue;
    const match = action.exec(code);
    if (!match && !planCounts(code) && !milestones.has(code) && !errors.has(code)) continue;
    const key = (event.attemptId ?? '') + '/' + (match ? match[3] : code);
    if (seen.has(key)) continue;
    seen.add(key);
    if (match) {
      const [, name, state, ordinal] = match;
      const status = state === 'Started' && detail.run.state !== agentState.running ? 'Unconfirmed' : state;
      rows.push({ event, name, ordinal, status, error: status === 'Failed' || status === 'Declined' });
    } else rows.push({ event, name: code, error: errors.has(code) });
  }
  return rows;
}

export function progressLabel(code: string | null | undefined, t: Translate) {
  if (!code) return '—';
  const counts = planCounts(code);
  if (counts) return t('Agent.Activity.PlanCounts', counts);
  if (milestones.has(code) || errors.has(code)) return t('Agent.Activity.' + code);
  const match = action.exec(code);
  if (match) return t('Agent.Activity.' + match[1], { number: match[3] }) + ' · ' + t('Agent.Activity.' + match[2]);
  return '—';
}

export function CodexActivity({ detail }: { detail: AgentCommandDetail }) {
  const { t, date } = useGlobalization();
  if (detail.run.agentTaskType !== agentCommand.coding) return null;
  const rows = activityRows(detail);
  if (!rows.length) return null;
  const title = t('Agent.Activity.Title');
  return <section aria-label={title} className="min-w-0 rounded-md border border-border">
    <h3 className="border-b border-border bg-muted px-3 py-2 text-sm font-semibold">{title}</h3>
    <ol aria-live="polite" aria-relevant="additions text" tabIndex={0} aria-label={title}
      className="max-h-60 divide-y divide-border overflow-auto px-3 text-sm">
      {rows.map(({ event, name, ordinal, status, error }) =>
        <li key={event.eventId ?? [event.attemptId, name, ordinal, status].join('/')}
          className="flex flex-wrap items-baseline gap-x-3 gap-y-1 py-2">
          <time dateTime={event.occurredAtUtc} className="text-xs text-muted-foreground">{date(event.occurredAtUtc)}</time>
          <span className={error ? 'break-words font-medium text-destructive' : 'break-words'}>
            {ordinal ? t('Agent.Activity.' + name, { number: ordinal }) : progressLabel(name, t)}
            {status && <> · {t('Agent.Activity.' + status)}</>}
          </span>
        </li>)}
    </ol>
  </section>;
}
