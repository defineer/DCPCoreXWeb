# Coding task flow from Analysis through Development

## Review and scope

This proposal revises the eight items on page 4 of the architect review. Pages 1–3 describe operator and recovery scenarios. They do not establish that those scenarios already work. Approval to develop each numbered task is separate from result approval inside the product. Stop after each task for review. Independent Testing and Deployment remain deferred.

The findings below come from source inspection. No service, browser, repository operation on a coding task, or live Codex execution was tested. Proposed decisions are pending confirmation at the relevant task.

## 1. Approve the exact stage result and enforce handoff rules

**Existing behavior.** React checks completion and saved blocking answers. AgentService checks the latest committed predecessor and reads its latest review. The run already has approval fields used for integration. An answer can change without changing the result ID.

**Proposed decision.** Let the task creator with current common-customer Administrator and stage access approve a current completed result. Require saved nonblank answers to blocking questions only. Treat existing results as unapproved. Record actor, time, run ID, result ID and review version, including a result with no review yet. Keep approval history. Changing saved answers or feedback requires fresh approval and makes dependent results stale. A revision gets its own approval. Development approval is informational for this scope and does not authorize or gate merge unless explicitly required.

**Deliver and verify.** Add a distinct result decision on the existing run. Keep Approve Result beside the stage action and show approval separately from execution state. Recheck the exact reviewed version and grant atomically on approval and new submission. Reject stale tabs, unsaved edits in the UI, and unauthorized direct requests. Recover an identical accepted request after a lost reply without creating another run. Verify duplicate approval, concurrent saves, optional questions, revision, and stale merge protection.

## 2. Make stage navigation and revision history unambiguous

**Existing behavior.** Overview links to the latest attempt and last result. Detail follows predecessor links. Those can identify different runs.

**Proposed decision.** Show the selected historical chain separately from the current eligible chain. A pending revision pauses new downstream submissions and merge. A failed or canceled revision leaves the previous approved result usable once any uncertain execution is settled. A newly committed upstream result invalidates dependent work.

**Deliver and verify.** Keep every tab and Overview reachable, including empty stages. Show disabled actions with reasons. Check deep links, back navigation, draft edits, inherited document versions, unavailable attachments, failed upload and retry. Revisions require explicit submission. Opening a historical result must never silently submit a different result or alter a branch.

## 3. Define durable run events and recovery rules before changing dispatch

**Proposed decision.** AgentService owns saved state. Give events a stable per-run order and identity independent of display timestamps. Distinguish assignment, acceptance, execution start, finalization and saved completion. Include review, revision, stale work, workspace preparation, cancellation and recovery events. Separate progress messages from state changes.

**Deliver and verify.** Persist business changes and their events consistently. Define replay after a cursor and full reload when history is unavailable. Test duplicate delivery, delayed acknowledgment, Stop racing completion, process restart and lost start responses. A confirmed result wins over an unconfirmed stop. Never automatically restart possibly started work.

## 4. Select an Executor and recover pre-start failures

**Decision needed.** The PDF says a missing default holds runs, but also describes fallback when the default is ineligible. Proposed rule: invalid configuration holds work and alerts administrators. A valid but offline, busy or ambiguously connected default permits fallback. Confirm timeout, tie-break direction and what counts as free capacity.

**Deliver and verify.** Reserve atomically per run. Prefer the eligible default, then greatest available outstanding capacity, then lowest installation ID. Respect separate CodingManagement limits. Reuse the original queue, run and deadline. Retry uncertain delivery only for the valid assignment. Fence old attempts before reassignment and require proof of no start. Test all busy, none online, duplicate instances, concurrent reservation, rejection, restart, deadline and late acknowledgment. Keep other workload policies intact.

## 5. Validate continuation and optional revert before exposing the action

**Decision needed.** Confirm whether revert covers all prior unmerged changes for this task or just the last generation. Proposed scope is all isolated, unmerged task changes. Preserve history with a compensating commit. Define the expected task head separately from the pinned repository base.

**Deliver and verify.** Default to continue. Bind the choice and reviewed head to submission identity. Serialize work per task. Validate ownership, clean workspace, base, head, prior outcome and merge state. Stop before Codex if verification fails. Check no prior work, no changes, foreign commits, branch drift, conflicts, prior merge and crash after revert. Retry must never revert twice. Preserve the preparation outcome if generation later fails.

## 6. Introduce shared SignalR subscriptions and prove recovery

**Existing behavior.** Execution Detail refreshes every five seconds during polling and every fifteen seconds for other task-linked detail views. Removing only the first interval leaves background refresh active.

**Deliver and verify.** Share one connection per signed-in app. Authorize each subscription and reauthorize on reconnect. Load saved state, subscribe and catch up across the gap. Deduplicate events and reload saved results on completion. Cover initial failure, reconnect exhaustion, manual reconnect, two pages, switching runs, sign-out and access loss. Keep idle completed pages current after review changes. Retire both detail timers and detail Refresh only after equivalent recovery is demonstrated. Preserve list refresh.

## 7. Display approved Codex Activity

**Decision needed.** Agree on allowed fields, retention, limits and which events survive reconnect. Proposed fields are role, phase, bounded action status and sanitized error category.

**Deliver and verify.** Filter at the owner before persistence or publication. Exclude raw prompts, document contents, command output and secrets. Test reconnect, high event volume, unauthorized access and concise failures. Activity must never substitute for saved completion.

## 8. Verify the complete flow and report evidence

Run focused checks with each task. Finish with a fixture matrix and separate signed-in owner-service results. Follow task creation, document selection, Analysis, saved answers, approval, Architecture, revision and Development. Include lost replies, stale tabs, unavailable Executors, reconnect, Stop, uncertain outcomes and safe workspace recovery. Check affected routes, dialogs, menus and grids at mobile portrait, short landscape, tablet and desktop sizes. Record failures and untested cases separately. Estimate usage and seek separate approval before live Codex calls. No actual merge or push is part of this plan.

## Source checkpoints

- Web repository, src/modules/core/agents/agent-task-stages.tsx lines 54–119 and 245–253, agent-stage-review.tsx lines 10–52, agent-task-overview.tsx latestRun and latestResult links, agent-commands.tsx lines 280–287 and 365, coding-changes.tsx lines 15–71.
- DCPCoreX, Src/Core/Agent/DCPCore.Agent/Application/AgentManager.cs lines 444–452, 1338–1385, 1730–1759 and 1863–1881. See also DCPCore.Agent.Entity.Common/Entities/AgentRun.cs lines 62–73.
- Project Context References, requirements 29 and 36, task-bound Development, coding capacity and execution settlement. Confirm deployment-specific configuration before implementation.
