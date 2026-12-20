export const agentPages = {
  command: 'WebAgentCommand',
  list: 'WebAgentExecutionList',
  detail: 'WebAgentExecutionDetail',
} as const;

export const agentActions = {
  submit: 'WebSubmitAgentCommand',
  stop: 'WebStopAgentCommand',
  merge: 'WebApproveAndMergeCodingAssignment',
  reject: 'WebRejectCodingAssignment',
  push: 'WebPushCodingVersionBranch',
} as const;
