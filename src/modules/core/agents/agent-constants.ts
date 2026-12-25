export const agentCommand = {
  text: 'TextCommand',
  coding: 'CodingCommand',
} as const;

export const agentRole = {
  general: 'StandardGeneralAgent',
  analyst: 'AnalystAgent',
  architect: 'ArchitectAgent',
  developer: 'DeveloperAgent',
  tester: 'TesterAgent',
} as const;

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
} as const;

export const agentReason = {
  defaultExecutorInvalid: 'DefaultExecutorInvalid',
  rejectedBeforeStart: 'RejectedBeforeStart',
} as const;

export const codingProgressEvent = 'CodingProgress';
