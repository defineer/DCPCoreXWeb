import { z } from 'zod';
import { withQuery, type HttpClientManager } from '@/shared/http';

const unsignedId = z.string().regex(/^(0|[1-9][0-9]{0,18})$/);
const runSchema = z.object({
  runId: unsignedId,
  stateRevision: unsignedId,
  state: z.enum(['Accepted', 'DispatchPending', 'WorkerAccepted', 'Running', 'CancelPending',
    'Canceled', 'Completed', 'Failed', 'Unknown']),
  acceptedAtUtc: z.string(),
  startedAtUtc: z.string().nullish(),
  completedAtUtc: z.string().nullish(),
  outcomeCode: z.string().nullish(),
});
const historySchema = z.object({
  attemptId: unsignedId.nullish(),
  stateRevision: unsignedId,
  eventType: z.string(),
  occurredAtUtc: z.string(),
  reasonCode: z.string().nullish(),
});
const detailSchema = z.object({
  run: runSchema,
  answer: z.string().nullish(),
  history: z.array(historySchema),
});

export type AgentRun = z.infer<typeof runSchema>;
export type AgentRunHistory = z.infer<typeof historySchema>;

export const maxAgentCommandLength = 8192;
export const agentRunPageSize = 50;
export const activeAgentStates = new Set<AgentRun['state']>(['Accepted', 'DispatchPending', 'WorkerAccepted', 'Running']);

const endpoint = '/api/agent/';

export function submitAgentCommand(http: HttpClientManager, requestKey: string, instructions: string) {
  return http.json(endpoint + 'submitagentcommand', runSchema,
    { method: 'POST', body: { contractVersion: 1, inputSchemaVersion: 'v1', requestKey, instructions } });
}

export function listAgentCommands(http: HttpClientManager, beforeRunId: string | undefined, signal: AbortSignal) {
  const path = endpoint + 'listagentcommands';
  return http.json(beforeRunId ? withQuery(path, { beforeRunId }) : path, z.array(runSchema), { signal });
}

export function getAgentCommand(http: HttpClientManager, runId: string, signal: AbortSignal) {
  return http.json(withQuery(endpoint + 'getagentcommand', { runId }), detailSchema, { signal });
}

export function stopAgentCommand(http: HttpClientManager, run: AgentRun) {
  return http.json(endpoint + 'stopagentcommand', runSchema,
    { method: 'POST', body: { runId: run.runId, expectedRevision: run.stateRevision } });
}

