# DCPCoreXWeb test organization

Group UI results by **Module → Feature → Test**. Use the module for `group`, the page or feature for `suite` and the Playwright or Vitest scenario title for `name`. Preserve parameter and viewport labels. Use the same names across fixture and live runs.

| Folder | Module | Example feature |
| --- | --- | --- |
| `agents` | Agent Management | Testing |
| `security` | Security | User Management |
| `workflow` | Workflow | Workflow Inbox |
| `shared` | Shared | HTTP Client |

For other modules use the application's English module and page names. Use lowercase kebab-case filenames and folder names. For example, `tests/browser/agents/coding-repository.spec.ts` maps to Agent Management → Coding Repository → the scenario title.

| Check | Path relative to this directory |
| --- | --- |
| Playwright fixture | `browser/<module>/<feature>.spec.ts` |
| Playwright live | `browser/<module>/<feature>.live.spec.ts` |
| Vitest | `<module>/<feature>.test.ts` or `.test.tsx` |

Reuse `browser/fixture-api.ts` for simulated responses and viewport checks. Playwright defaults to fixtures. Set `DCP_TEST_BASE_URL` only for an authorized live environment. Live checks are discovered separately.

Classify cases in mixed files by the feature they exercise. When a change requires editing tests, migrate only the affected cases. Preserve titles, assertions, setup and execution mode. Compare discovery before and after the move to avoid missing or duplicate cases. Moving a case alone keeps its Existing origin.
