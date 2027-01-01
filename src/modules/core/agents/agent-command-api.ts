import { z } from 'zod';
import { confirmCommand, withQuery, type HttpClientManager } from '@/shared/http';
import { agentCommand, agentState } from './agent-constants';

const activeStates = [agentState.accepted, agentState.waitingForExecutor, agentState.dispatchPending,
  agentState.workerAccepted, agentState.running] as const;

const unsignedId = z.string().regex(/^(0|[1-9][0-9]{0,18})$/);
const codingStage = z.enum(['Analysis', 'Architecture', 'Development', 'Testing', 'Merge', 'DeploymentPlanning', 'Deployment']);
const decision = z.enum(['Draft', 'Approved', 'Rejected', 'RevisionRequested']);
const runSchema = z.object({
  runId: unsignedId,
  agentTaskType: z.enum([agentCommand.text, agentCommand.coding]),
  codingStage: codingStage.nullish(),
  agentDefinitionKey: z.string().nullish(),
  productKeyName: z.string().nullish(),
  productVersion: z.string().nullish(),
  agentTaskId: unsignedId.nullish(),
  stateRevision: unsignedId,
  state: z.enum([...activeStates, agentState.cancelPending, agentState.canceled, agentState.completed, agentState.failed, agentState.unknown, agentState.skipped]),
  acceptedAtUtc: z.string(),
  startedAtUtc: z.string().nullish(),
  completedAtUtc: z.string().nullish(),
  inputTokens: unsignedId.nullish(),
  outputTokens: unsignedId.nullish(),
  outcomeCode: z.string().nullish(),
});
const historySchema = z.object({
  eventId: unsignedId.optional(),
  attemptId: unsignedId.nullish(),
  stateRevision: unsignedId,
  eventType: z.string(),
  occurredAtUtc: z.string(),
  reasonCode: z.string().nullish(),
});
const stageResultSchema = z.object({
  resultRevision: z.string().nullish(), integrationStarted: z.boolean().optional(),
  runId: unsignedId, resultId: z.string(), predecessorRunId: unsignedId.nullish(), predecessorReviewId: unsignedId.nullish(),
});
const stageReviewSchema = z.object({
  decision: decision.nullish(), reviewedBy: z.number().nullish(), reviewedAtUtc: z.string().nullish(),
  reviewId: unsignedId,
  approved: z.boolean().optional(),
  sourceRunId: unsignedId.optional(),
  questions: z.array(z.object({ question: z.string(), blocking: z.boolean() })),
  answers: z.array(z.string()),
  feedback: z.string().nullish(),
});
export type AgentCodingStageReviewView = z.infer<typeof stageReviewSchema>;

const taskStageSchema = z.object({
  codingStage,
  latestRun: runSchema.nullish(),
  latestResult: stageResultSchema.nullish(),
  hasPendingRun: z.boolean().optional(),
});

const testingOptionsSchema = z.object({
  executeExistingTests: z.boolean(), scope: z.enum(['Relevant', 'All']),
  generateTests: z.boolean(), executeGeneratedTests: z.boolean(), additionalInstructions: z.string().nullish(),
  previousRunId: unsignedId.nullish(),
});
export type TestingOptions = z.infer<typeof testingOptionsSchema>;

const testExecutionSchema = z.object({
  group: z.string(), suite: z.string(), name: z.string(), origin: z.enum(['Existing', 'Generated', 'Modified']),
  status: z.enum(['Passed', 'Failed', 'Blocked', 'NotExecuted']), durationMs: z.number().nullish(), message: z.string().nullish(),
});
const testingResultSchema = z.object({
  existing: z.string(), generation: z.string(), generated: z.string(), outcome: z.string(),
  report: z.string(), revision: z.string(), generatedRevision: z.string().nullish(), generatedRunId: unsignedId.nullish(),
  testCount: z.number(), failedCount: z.number(), tests: z.array(testExecutionSchema), findings: z.array(z.string()),
  files: z.array(z.object({ path: z.string(), previousPath: z.string().nullish(), changeType: z.string() })),
});
export type TestingResult = z.infer<typeof testingResultSchema>;

const detailSchema = z.object({
  deploymentResult: z.object({
    advice: z.string().nullish(), settingsVersion: z.string().nullish(), failure: z.string().nullish(),
    target: z.string(), environment: z.string(), release: z.string(), revision: z.string(), status: z.string(),
    components: z.array(z.string()), actions: z.array(z.string()), deploymentRunId: z.string().nullish(),
    exitCode: z.number().nullish(), operations: z.array(z.string()).nullish(), partialInstallation: z.boolean().nullish(),
  }).nullish(),
  deploymentChoices: z.array(z.object({
    unresolved: z.boolean().optional(),
    name: z.string(), environment: z.string(), components: z.array(z.string()), actions: z.array(z.string()),
  })).nullish(),
  canSkipTesting: z.boolean().optional(), deploymentPlanResultId: z.string().nullish(),
  deploymentVersion: z.string().nullish(), testedRevision: z.string().nullish(),
  testingOptions: testingOptionsSchema.nullish(), testingResult: testingResultSchema.nullish(),
  canGenerateTests: z.boolean().nullish(), availableTestRevision: z.string().nullish(),
  previousDevelopmentRunId: unsignedId.nullish(), revertPreviousChanges: z.boolean().optional(), revertRevision: z.string().nullish(),
  taskStages: z.array(taskStageSchema).optional(),
  run: runSchema,
  agentTaskId: unsignedId.nullish(),
  latestAnalysis: stageResultSchema.nullish(),
  latestArchitecture: stageResultSchema.nullish(),
  latestDevelopment: stageResultSchema.nullish(),
  resultId: z.string().nullish(),
  instructions: z.string().nullish(),
  predecessorRunId: unsignedId.nullish(),
  predecessorResultId: z.string().nullish(),
  predecessorReviewId: unsignedId.nullish(),
  outdated: z.boolean().optional(),
  baseRevision: z.string().nullish(), resultRevision: z.string().nullish(), revisionReviewId: unsignedId.nullish(),
  answer: z.string().nullish(),
  history: z.array(historySchema),
  historyCursor: z.string().regex(/^[0-9]{1,19}:[0-9]{1,19}$/).nullish(),
  historyReset: z.boolean().optional(),
  hasMoreEvents: z.boolean().optional(),
  stageReview: stageReviewSchema.nullish(),
  appliedStageReview: stageReviewSchema.nullish(),
});

const changeSchema = z.object({
  path: z.string(), previousPath: z.string().nullish(), changeType: z.enum(['Added', 'Modified', 'Deleted', 'Renamed']),
});
const reviewSchema = z.object({
  assignmentBranch: z.string(), versionBranch: z.string(), resultRevision: z.string(), versionRevision: z.string(),
  decision: decision.nullish(), mergeRunId: unsignedId.nullish(), pushedAtUtc: z.string().nullish(), status: z.string(), files: z.array(changeSchema),
  canMerge: z.boolean().default(false), canReject: z.boolean().default(false), canPush: z.boolean().default(false),
});
export type CodingChange = z.infer<typeof changeSchema>;
export type ReviewAction = 'ApproveAndMergeCodingAssignment' | 'RejectCodingAssignment' | 'PushCodingVersionBranch';

export type AgentCommandDetail = z.infer<typeof detailSchema>;
export type AgentRun = z.infer<typeof runSchema>;
export type AgentRunHistory = z.infer<typeof historySchema>;

export const maxAgentCommandLength = 8192;
export const agentRunPageSize = 50;
export const activeAgentStates = new Set<AgentRun['state']>(activeStates);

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
  stages: z.array(taskStageSchema),
  history: z.array(runSchema).optional(),
  hasOlderRuns: z.boolean().optional(),
});

export const agentTaskPageSize = 25;

export function searchAgentTasks(http: HttpClientManager, search: string, beforeTaskId: string | undefined, signal: AbortSignal) {
  return http.json(withQuery(endpoint + 'searchagenttasks', {
    ...(search ? { search } : {}), ...(beforeTaskId ? { beforeTaskId } : {}),
  }),
    z.array(agentTaskSchema), { signal });
}

export function getAgentTaskOverview(http: HttpClientManager, agentTaskId: string, signal: AbortSignal, beforeRunId?: string) {
  return http.json(withQuery(endpoint + 'getagenttaskoverview', {
    agentTaskId, ...(beforeRunId ? { beforeRunId } : {}),
  }), taskOverviewSchema, { signal });
}

export type AgentTaskDraft = Pick<z.infer<typeof agentTaskSchema>, 'originalRequest' | 'productKeyName' | 'productVersion'>;

export function createAgentTask(http: HttpClientManager, draft: AgentTaskDraft) {
  return http.json(endpoint + 'createagenttask', agentTaskSchema, { method: 'POST', body: draft });
}

export function getAgentTask(http: HttpClientManager, agentTaskId: string, signal: AbortSignal) {
  return http.json(withQuery(endpoint + 'getagenttask', { agentTaskId }), agentTaskSchema, { signal });
}

export async function setAgentTaskDocumentActive(http: HttpClientManager, agentTaskId: string, documentObjectId: string,
  isActive: boolean, signal: AbortSignal) {
  const result = await http.json(withQuery(endpoint + 'setagenttaskdocumentactive', { agentTaskId, documentObjectId, isActive: String(isActive) }),
    z.object({ success: z.boolean(), message: z.string().nullish() }), { method: 'POST', signal });
  confirmCommand(result);
}

export function saveAgentCodingStageReview(http: HttpClientManager, body: {
  runId: string; resultId: string; previousReviewId: string; answers: string[]; feedback: string;
  decision: z.infer<typeof decision>;
  skipTesting?: boolean; latestTestingRunId?: string;
}) {
  return http.json(endpoint + 'saveagentstagereview', stageReviewSchema, { method: 'POST', body });
}

export type CodingContext = {
  deploymentVersion?: string;
  testingOptions?: TestingOptions;
  previousDevelopmentRunId?: string;
  previousDevelopmentRevision?: string;
  revertPreviousChanges?: boolean;
  revisionReviewId?: string;
  predecessorReviewId?: string;
  agentTaskId?: string;
  productKeyName: string;
  productVersion: string;
  predecessorRunId?: string;
  predecessorResultId?: string;
  baseRevision?: string;
};

export type CommandDraft = { instructions: string } & (
  | { type: typeof agentCommand.text }
  | { type: typeof agentCommand.coding; agent: string; context: CodingContext }
);

export function submitAgentCommand(http: HttpClientManager, requestKey: string, draft: CommandDraft) {
  const coding = draft.type === agentCommand.coding ? {
    agentDefinitionKey: draft.agent,
    taskContext: draft.context,
  } : {};
  return http.json(endpoint + 'submitagentcommand', runSchema,
    { method: 'POST', body: { contractVersion: 1, inputSchemaVersion: 'v1', requestKey, instructions: draft.instructions, ...coding } });
}

export function listAgentCommands(http: HttpClientManager, beforeRunId: string | undefined, signal: AbortSignal) {
  const path = endpoint + 'listagentcommands';
  return http.json(beforeRunId ? withQuery(path, { beforeRunId }) : path, z.array(runSchema), { signal });
}

export function getAgentCommand(http: HttpClientManager, runId: string, signal: AbortSignal, historyCursor?: string, includeTestingEvidence = false) {
  return http.json(withQuery(endpoint + 'getagentcommand', {
    runId, ...(historyCursor ? { historyCursor } : {}), ...(includeTestingEvidence ? { includeTestingEvidence: 'true' } : {}),
  }), detailSchema, { signal });
}

// Each detail page owns its checkpoint. Publish only complete reads, never a partially recovered page.
export function createRunHistoryLoader(http: HttpClientManager, runId: string) {
  let checkpoint: string | undefined;
  let saved = new Map<string, AgentRunHistory>();
  return async (signal: AbortSignal) => {
    let cursor = checkpoint;
    const events = new Map(saved);
    const pages = new Set<string>();
    for (;;) {
      const detail = await getAgentCommand(http, runId, signal, cursor);
      signal.throwIfAborted();
      if (detail.run.runId !== runId) throw new Error('Unexpected run identity');
      if (!detail.historyCursor) {
        checkpoint = undefined;
        saved.clear();
        return detail;
      }
      // Initial responses contain only the newest page. Recover older action starts before saving the cursor.
      if (cursor === undefined && detail.run.agentTaskType === agentCommand.coding &&
        BigInt(detail.historyCursor.split(':')[1]) > BigInt(detail.history.length)) {
        cursor = '0:0';
        continue;
      }
      if (detail.historyReset) events.clear();
      for (const event of detail.history) {
        if (!event.eventId) throw new Error('Missing run event identity');
        events.set(event.eventId, event);
      }
      if (!detail.hasMoreEvents) {
        saved = events;
        checkpoint = detail.historyCursor;
        const history = [...events.values()].sort((left, right) =>
          BigInt(left.eventId!) > BigInt(right.eventId!) ? -1 : BigInt(left.eventId!) < BigInt(right.eventId!) ? 1 : 0);
        return { ...detail, history };
      }
      if (pages.has(detail.historyCursor) || cursor === detail.historyCursor) throw new Error('Run history did not advance');
      cursor = detail.historyCursor;
      pages.add(cursor);
    }
  };
}

export function getCodingChanges(http: HttpClientManager, runId: string, signal: AbortSignal) {
  return http.json(withQuery(endpoint + 'getcodingassignmentchanges', { runId }), reviewSchema, { signal });
}

export function reviewCodingAssignment(http: HttpClientManager, run: AgentRun, review: z.infer<typeof reviewSchema>,
  action: ReviewAction, verifyMergeRunId?: string) {
  const { assignmentBranch, versionBranch, resultRevision, versionRevision } = review;
  return http.json(endpoint + action.toLowerCase(), runSchema, { method: 'POST', body: {
    runId: run.runId, expectedRevision: run.stateRevision, assignmentBranch, versionBranch, resultRevision, versionRevision,
    ...(verifyMergeRunId ? { verifyMergeRunId } : {}),
  } });
}

export function stopAgentCommand(http: HttpClientManager, run: AgentRun) {
  return http.json(endpoint + 'stopagentcommand', runSchema,
    { method: 'POST', body: { runId: run.runId, expectedRevision: run.stateRevision } });
}

