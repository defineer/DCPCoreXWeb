export const agentCommand = {
  text: 'GeneralTask',
  coding: 'CodingTask',
} as const;

export const agentRole = {
  general: 'StandardGeneralAgent',
  analyst: 'AnalystAgent',
  architect: 'ArchitectAgent',
  developer: 'DeveloperAgent',
  tester: 'TesterAgent',
  deployer: 'DeployerAgent',
} as const;

export const stageNames = {
  [agentRole.analyst]: 'Analysis', [agentRole.architect]: 'Architecture', [agentRole.developer]: 'Development',
  [agentRole.tester]: 'Testing', [agentRole.deployer]: 'Deployment',
} as const;
export const stages = Object.entries(stageNames).map(([role, key]) => ({ role, key }));

export const agentState = {
  accepted: 'Accepted',
  waitingForExecutor: 'WaitingForExecutor',
  dispatchPending: 'DispatchPending',
  workerAccepted: 'WorkerAccepted',
  running: 'Running',
  cancelPending: 'CancelPending',
  canceled: 'Canceled',
  completed: 'Completed',
  failed: 'Failed',
  unknown: 'Unknown',
  skipped: 'Skipped',
} as const;

export const agentReason = {
  defaultExecutorInvalid: 'DefaultExecutorInvalid',
  rejectedBeforeStart: 'RejectedBeforeStart',
} as const;

export const codingProgressEvent = 'CodingProgress';
