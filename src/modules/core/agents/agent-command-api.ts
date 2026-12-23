import { z } from 'zod';
import { withQuery, type HttpClientManager } from '@/shared/http';
import { documentVersionPin, type DocumentVersionPin } from '@/shared/document-operations';

const unsignedId = z.string().regex(/^(0|[1-9][0-9]{0,18})$/);
const runSchema = z.object({
  runId: unsignedId,
  commandType: z.string().nullish(),
  agentDefinitionKey: z.string().nullish(),
  productKeyName: z.string().nullish(),
  productVersion: z.string().nullish(),
  taskId: z.string().nullish(),
  agentTaskId: unsignedId.nullish(),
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
const stageResultSchema = z.object({ runId: unsignedId, resultId: z.string(), predecessorRunId: unsignedId.nullish() });
const stageReviewSchema = z.object({
  reviewId: unsignedId,
  sourceRunId: unsignedId.optional(),
  questions: z.array(z.object({ question: z.string(), blocking: z.boolean() })),
  answers: z.array(z.string().nullable()),
  feedback: z.string().nullish(),
});
export type AgentStageReviewView = z.infer<typeof stageReviewSchema>;

const detailSchema = z.object({
  run: runSchema,
  agentTaskId: unsignedId.nullish(),
  latestAnalysis: stageResultSchema.nullish(),
  latestArchitecture: stageResultSchema.nullish(),
  latestDevelopment: stageResultSchema.nullish(),
  resultId: z.string().nullish(),
  instructions: z.string().nullish(),
  predecessorRunId: unsignedId.nullish(),
  predecessorResultId: z.string().nullish(),
  revision: z.string().nullish(),
  answer: z.string().nullish(),
  history: z.array(historySchema),
  documentVersions: z.array(documentVersionPin).nullish(),
  stageReview: stageReviewSchema.nullish(),
  appliedStageReview: stageReviewSchema.nullish(),
});

const changeSchema = z.object({
  path: z.string(), previousPath: z.string().nullish(), changeType: z.enum(['Added', 'Modified', 'Deleted', 'Renamed']),
});
const reviewSchema = z.object({
  assignmentBranch: z.string(), versionBranch: z.string(), assignmentRevision: z.string(), versionRevision: z.string(),
  approvalStatus: z.string(), status: z.string(), files: z.array(changeSchema),
  canMerge: z.boolean().default(false), canReject: z.boolean().default(false), canPush: z.boolean().default(false),
});
export type CodingChange = z.infer<typeof changeSchema>;
export type ReviewAction = 'ApproveAndMergeCodingAssignment' | 'RejectCodingAssignment' | 'PushCodingVersionBranch';

export type AgentCommandDetail = z.infer<typeof detailSchema>;
export type AgentRun = z.infer<typeof runSchema>;
export type AgentRunHistory = z.infer<typeof historySchema>;

export const maxAgentCommandLength = 8192;
export const agentRunPageSize = 50;
export const activeAgentStates = new Set<AgentRun['state']>(['Accepted', 'DispatchPending', 'WorkerAccepted', 'Running']);

const endpoint = '/api/agent/';

const agentTaskSchema = z.object({
  agentTaskId: unsignedId,
  originalRequest: z.string(),
  productKeyName: z.string(),
  productVersion: z.string(),
});

export type AgentTask = z.infer<typeof agentTaskSchema>;

const taskOverviewSchema = z.object({
  task: agentTaskSchema,
  stages: z.array(z.object({
    agentDefinitionKey: z.enum(['AnalystAgent', 'ArchitectAgent', 'DeveloperAgent']),
    latestRun: runSchema.nullish(),
    latestResult: stageResultSchema.nullish(),
  })),
});

export const agentTaskPageSize = 25;

export function searchAgentTasks(http: HttpClientManager, search: string, beforeTaskId: string | undefined, signal: AbortSignal) {
  return http.json(withQuery(endpoint + 'searchagenttasks', {
    ...(search ? { search } : {}), ...(beforeTaskId ? { beforeTaskId } : {}),
  }),
    z.array(agentTaskSchema), { signal });
}

export function getAgentTaskOverview(http: HttpClientManager, agentTaskId: string, signal: AbortSignal) {
  return http.json(withQuery(endpoint + 'getagenttaskoverview', { agentTaskId }), taskOverviewSchema, { signal });
}

export type AgentTaskDraft = Pick<z.infer<typeof agentTaskSchema>, 'originalRequest' | 'productKeyName' | 'productVersion'>;

export function createAgentTask(http: HttpClientManager, draft: AgentTaskDraft) {
  return http.json(endpoint + 'createagenttask', agentTaskSchema, { method: 'POST', body: draft });
}

export function getAgentTask(http: HttpClientManager, agentTaskId: string, signal: AbortSignal) {
  return http.json(withQuery(endpoint + 'getagenttask', { agentTaskId }), agentTaskSchema, { signal });
}

export function saveAgentStageReview(http: HttpClientManager, body: {
  runId: string; resultId: string; previousReviewId: string; answers: string[]; feedback: string;
}) {
  return http.json(endpoint + 'saveagentstagereview', stageReviewSchema, { method: 'POST', body });
}

export type CodingContext = {
  revisionReviewId?: string;
  agentTaskId?: string;
  productKeyName: string;
  productVersion: string;
  taskId: string;
  predecessorRunId?: string;
  predecessorResultId?: string;
  revision?: string;
  documentVersions?: DocumentVersionPin[];
};

export type CommandDraft = { instructions: string } & (
  | { type: 'TextCommand' }
  | { type: 'CodingCommand'; agent: string; context: CodingContext }
);

export function submitAgentCommand(http: HttpClientManager, requestKey: string, draft: CommandDraft) {
  const coding = draft.type === 'CodingCommand' ? {
    agentDefinitionKey: draft.agent,
    taskContext: { ...draft.context, taskId: draft.context.taskId || undefined },
  } : {};
  return http.json(endpoint + 'submitagentcommand', runSchema,
    { method: 'POST', body: { contractVersion: 1, inputSchemaVersion: 'v1', requestKey, instructions: draft.instructions, ...coding } });
}

export function listAgentCommands(http: HttpClientManager, beforeRunId: string | undefined, signal: AbortSignal) {
  const path = endpoint + 'listagentcommands';
  return http.json(beforeRunId ? withQuery(path, { beforeRunId }) : path, z.array(runSchema), { signal });
}

export function getAgentCommand(http: HttpClientManager, runId: string, signal: AbortSignal) {
  return http.json(withQuery(endpoint + 'getagentcommand', { runId }), detailSchema, { signal });
}

export function getCodingChanges(http: HttpClientManager, runId: string, signal: AbortSignal) {
  return http.json(withQuery(endpoint + 'getcodingassignmentchanges', { runId }), reviewSchema, { signal });
}

export function reviewCodingAssignment(http: HttpClientManager, run: AgentRun, review: z.infer<typeof reviewSchema>,
  action: ReviewAction) {
  const { assignmentBranch, versionBranch, assignmentRevision, versionRevision } = review;
  return http.json(endpoint + action.toLowerCase(), runSchema, { method: 'POST', body: {
    runId: run.runId, expectedRevision: run.stateRevision, assignmentBranch, versionBranch, assignmentRevision, versionRevision,
  } });
}

export function stopAgentCommand(http: HttpClientManager, run: AgentRun) {
  return http.json(endpoint + 'stopagentcommand', runSchema,
    { method: 'POST', body: { runId: run.runId, expectedRevision: run.stateRevision } });
}

