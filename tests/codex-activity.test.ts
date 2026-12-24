import { expect, it } from 'vitest';
import type { AgentCommandDetail, AgentRunHistory } from '@/modules/core/agents/agent-command-api';
import { activityRows, progressLabel } from '@/modules/core/agents/codex-activity';
import { localize } from '@/shared/globalization';

const stamp = '2026-12-19T10:00:00Z';
const event = (reasonCode: string, attemptId = '9007199254740993'): AgentRunHistory => ({
  reasonCode, attemptId, eventType: 'CodingProgress', stateRevision: '4', occurredAtUtc: stamp,
});
const detail = (history: AgentRunHistory[]): AgentCommandDetail => ({
  run: { runId: '8', state: 'Running', stateRevision: '4', commandType: 'CodingCommand', acceptedAtUtc: stamp },
  history,
});

it('pairs activity across duplicate deliveries and keeps distinct attempts separate', () => {
  const rows = activityRows(detail([
    event('CodexFileChangeFailed.2'), event('CodexFileChangeStarted.2'),
    event('CodexCommandCompleted.1'), event('CodexCommandCompleted.1'), event('CodexCommandStarted.1'),
    event('CodexCommandDeclined.1', '9007199254740992'),
  ]));
  expect(rows.map(row => [row.name, row.ordinal, row.status, row.error])).toEqual([
    ['FileChange', '2', 'Failed', true], ['Command', '1', 'Completed', false], ['Command', '1', 'Declined', true],
  ]);
});

it('does not infer success from a terminal run or expose arbitrary activity text', () => {
  const run = detail([event('CodexToolStarted.12'), event('CodexCommandCompleted.13'),
    event('CodexPlan.1.8.3'), event('CodexProgress: private output'), event('CodexIdleTimeout')]);
  run.run.state = 'Unknown';
  const rows = activityRows(run);
  expect(rows).toHaveLength(2);
  expect(rows[0].status).toBe('Unconfirmed');
  expect(rows[1].error).toBe(true);
  const t = localize.bind(null, 'en-US');
  expect(progressLabel('CodexProgress: private output', t)).toBe('—');
  expect(progressLabel('CodexPlan.1.2.3', t)).toContain('2 of 3');
  expect(progressLabel('CodexCommandStarted.1', localize.bind(null, 'tr-TR'))).toContain('Komut #1');
});
