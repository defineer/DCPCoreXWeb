# Core module migration progress

## Header dark mode on 7 December 2026

The signed-in header provides a dark-mode toggle in both navigation layouts under WEB-056 and WEB-073. It applies immediately across workspace routes. My Preferences preserves the active top-bar theme when the Theme field is unchanged. Saving a changed Theme choice applies that choice and clears the temporary override. Reloading the app applies the saved theme. The System setting follows the device theme. Shared styles include dark colors for chart series and toast notifications.

## Browser session time zone on 29 November 2026

CoreService projects an IANA time zone on browser sign-in and session restoration. A successful browser My Preferences save applies the confirmed time zone to the session and returns its IANA ID for React. The preferences form continues to load and submit the stored ID. React accepts equivalent IANA aliases during sign-in.

## AIFramework repair follow-up on 29 November 2026

The service ownership table reflects the current upstream configuration. AIFramework uses port 9170. Earlier signed-in dashboard and Command Activity checks are recorded in the [live verification log](core-live-verification.md#aiframework-repair-verification-status-on-29-november-2026). The current signed-in read retest passed for both dashboards and Command Activity search on the 9170 upstream. The authenticated backend Text response and successful-call accounting also passed. AIFrameworkTODO R10 remains open for live event delivery because both AI event definitions were inactive in Development. ReleaseTODO B12 tracks the protected activity response and server-side redaction.

## Blazor and React interaction audit on 28 November 2026

The static inventory compared 67 in-scope Razor components across the feature groups below. The 31 Core route paths match exactly. The other 36 components map to dialogs, editors, or controls in those flows. The review also checked shared sign-in and account routes, application navigation, and the Blazor toolbar, modal, grid and Documents behavior. It compared Razor fields, grid columns and code-behind action handlers with React entry points and inspected owner contracts for the changes below. The [live verification log](core-live-verification.md) records runtime coverage separately.

| Severity | React correction |
| --- | --- |
| High | Separated List New and Edit grants from editor Save for Assets, Configuration catalogs and schemas, Customers, Event definitions and mappings, JSON Objects, Licences and Customer Licences, Notifications and templates, Roles, Workgroups, Memberships, and individual Access Model grants. Each entry point still requires editor access. The editor is read-only without Save. Customer Administrator Setup keeps its existing authority requirement. |
| Medium | Restored preference-based paging to the migrated flat lists, expandable trees, Workflow History, and Documents. Tree and SQL result grids retain their source pager placement. Event Records and My Sessions use the saved pager placement with their existing service paging. New client-side page selection clears record selection and preserves the export scope. |
| Medium | Restored Documents metadata export for users with document View access. It exports the current record's visible attachment metadata, preserves exact document IDs, and offers XLSX, CSV and PDF. |
| Medium | Restored the explicit Workflow Inbox Query action and the Workflow History state key in the grid and export. |
| Low | My Sessions initializes dates in the user's configured time zone. A disabled toolbar group now also disables its open child commands. |

### Cases requiring owner or product follow-up

| Severity | Case | Current evidence or dependency |
| --- | --- | --- |
| High | Read-only editor requests | CoreService's Asset, Customer, Event, Licence and Customer Licence detail handlers now accept the Edit grant independently of Save. They retain the editor page grant, tenant scope and applicable parent checks. The Debug build and five browser fixtures passed. Signed-in verification with the limited grant set is tracked in the live verification log. |
| High | Protected detail responses | ReleaseTODO B12 remains a backend item for owner approval of field lists and record scopes and server-side redaction. React retains the current metadata screens and Configuration's write-only replacement contract. |
| Medium | Configured workflows and SQL | Workflow Open needs populated owner work items with supported destinations and valid record context. The last live Report check returned no configured browser connection. Both need owner-backed verification with suitable data. |
| Medium | Optional applications | The prior signed-in audit found that AI Data Analytics and Collaboration led to Home with an empty sidebar. Their routes are outside the approved non-CMS Core migration. Confirm which application choices should appear for these deployments. |

### Home summary follow-up

CoreService now includes the signed-in customer's name and the user's full name in its browser session response. React Home uses those fields. The account menu continues to use the preferred display name. If the connected CoreService build does not supply the fields, Home shows a dash for each missing value. The [verification log](core-live-verification.md#home-summary-and-redacted-detail-review-on-28-november-2026) records the build and browser checks.

The legacy inventory contains 67 non-CMS Razor components, including 31 routed pages. React registers all 31 routes. Related operations with outstanding work are listed below. CMS Management is outside this migration.

## Backlog status

- **Event Records full filtered export is complete in code.** The export uses the current filters and the signed-in tenant's paged results. A Chrome fixture verified export across multiple API pages. Signed-in service verification remains open.
- **Backend redaction remains open under ReleaseTODO B12.** It covers Configuration, Event, and AIFramework responses. The React activity detail shows metadata, usage, and costs.
- The other in-scope code transformation items are closed. The live verification log tracks signed-in checks. ReleaseTODO tracks production gates and the explicitly deferred protected payload views.

## Component inventory

| Legacy group | Razor components | Current React coverage |
| --- | ---: | --- |
| Access Management | 2 | Access Model tree, individual grant dialog, and export. Users can select an individual grant on a conflicting row to view it or edit its status, as in Blazor. Authorized users can also resolve equivalent duplicates. |
| Agent Management | 1 | Dashboard calls Agent Service for registered agents and counts by type. Older, unscoped runtime registrations must register again with the updated owner. |
| AI Management | 4 | Framework and provider dashboards and command activity search call AIFramework Service. Activity detail exposes metadata, usage, costs, and both provider unit prices. Protected command, parameter, and error views are tracked in ReleaseTODO. |
| Asset Management | 3 | Asset list, editor, exports, and date-filtered dashboard implemented. |
| Configuration Element Management | 9 | Type, schema, and element maintenance. The scoped value-version list supports New, View, Edit, Delete, and metadata export. New and Edit support schema and tenant-scoped object selection and write-only JSON replacement. Protected value detail is tracked in ReleaseTODO. |
| Customer Management | 2 | Customer list, exports, New, existing-record maintenance, and first-administrator setup status and retry. Under CONF-043, provisioning uses the existing setup-specific Security path and login evaluates the customer's licence. |
| Event Management | 5 | Dashboard, definition list and editor, Event Notification mappings, and tenant-scoped record search, metadata detail and export. The browser remains scoped to the signed-in tenant. Protected event detail is tracked in ReleaseTODO. |
| JSON Object Management | 2 | Search, editor, and lifecycle operations call JSON Object Service. Object and parent IDs retain their full precision. Store selection stays in the owning manager. |
| Licence Management | 4 | Licence and Customer Licence lists, exports, details, and maintenance implemented. |
| Notification Management | 6 | Definition and template lists and editors implemented, including channel items, language content, and Event Notification mappings. |
| Report Management | 1 | SQL Client calls Report Service. The browser selects from configured connection keys and displays returned rows. |
| Role Management | 4 | Role list, editor, and Role User membership dialogs implemented, with exports for both lists. |
| System Management | 10 | The Service Dashboard calls Service Management and Event. Cache, queue, and runtime table pages and related dialogs call Data Management Service. Queue Item and Runtime Table Row lists support exports. |
| User Management | 4 | User list, editor, related Roles and Access Models, and User Role membership dialogs implemented. User Role membership supports exports. |
| Workflow Management | 6 | Inbox, history, and transition dialogs call Workflow Service. Delegation choices come from Security. |
| Workgroup Management | 4 | Workgroup tree, editor, and Workgroup User membership dialogs implemented, with exports for both lists. |

## Service ownership

The earlier pages use the appropriate Security, Configuration, Asset, Event, and Notification subcontrollers hosted by CoreService. The User Edit document panel uses the existing Document Service client behind its browser endpoint.

The eleven additional pages use the canonical `/api/<service>/<operation>` paths of their Blazor references. Vite and the React static host route each service prefix to its existing local upstream. CoreService handles its own modules. Agent, AIFramework, Data Management, JSON Object, Report, and Workflow respond on their own ports.

| Owner | Local upstream |
| --- | ---: |
| CoreService | 9100 |
| Workflow | 9120 |
| JSON Object | 9130 |
| Data Management | 9150 |
| Report | 9140 |
| Agent | 9180 |
| AIFramework | 9170 |

The SQL Client lists approved names from `BrowserReport:ConnectionKeys` in Report Service. Each key must resolve to a Report connection with the intended database-level privileges. The independent services now use their existing ServiceUser JWT to authenticate to CoreService's private session validator. They execute each permitted operation under the signed-in user's identity.

## Transformation review on 26 November 2026

- The 67 non-CMS Razor components include 31 routable pages. The React router contains all 31 paths. A signed-in Debug browser check opened those 31 and eight shared pages without a visible request error.
- All 51 independent-service browser allowlist entries match a real handler and HTTP method in the owning service. Vite and the React NGINX template use the same six independent owner groups. CoreService handles its co-hosted management areas. Service Dashboard combines Data Management and Event. Workflow delegation obtains its users from Security. User Edit documents pass through the scoped CoreService browser endpoint, and the Document Service log confirmed its read returned HTTP 200.
- TypeScript, the React production build, 18 unit tests, and 76 Chrome fixture tests passed. Fixture coverage is separate from signed-in Debug reads. This review submitted no live writes, SQL execution, grants, or migrations.

### Remaining cases

| Case | Finding |
| --- | --- |
| Queue item and runtime table row saves | New and Edit use their respective list action grants and require access to the editor. Save uses the editor's separate Save grant. Data Management checks the editor and Save grant along with the existing list scope. Signed-in save verification remains open. |
| Documents and Workflow | The document ID parser and Workflow Open route checks were fixed in the shared component stage. Signed-in Documents list and Refresh and Workflow Inbox returned HTTP 200. The live Inbox had no work items. Live document writes, actual work-item targets and transitions remain unverified. |
| Legacy feature parity | Protected payload views are deferred to ReleaseTODO. A Configuration version with nonempty content can move scope only when its content is replaced in the same write. Conflicting Access Model grants use Blazor's per-grant status editor. Event Records remain tenant-scoped by decision. |
| Release and HTTPS | The current live evidence applies to Debug. The production topology deploys the independent owners as separate services under SVC-087. The installed HTTPS environment must supply the exact browser origin and validator authority for the owning services. No end-to-end Release or HTTPS retest was performed. |
| SQL Client | The Report Service connection lookup passed. The browser connection allowlist was empty, so SQL execution remains unverified. |

## Route and action comparison on 27 November 2026

- Inventoried all 67 in-scope Razor components and matched all 31 routed paths against the React route table. Compared declared page actions and legacy export handlers with the React implementations. This static comparison did not verify every field, state, or interaction.
- Restored Configuration value-version Delete with confirmation, an element- and customer-scoped browser endpoint, and the existing Configuration soft delete. The Versions list continues to return metadata. ReleaseTODO B12 tracks backend approval and redaction for protected detail.
- Restored exports for Configuration version metadata, Customers, Licences, Customer Licences, Access Models, Roles, Workgroups, their membership lists, Queue Items, and Runtime Table Rows. Event Records can now export all filtered records through the existing tenant-scoped paged reads. The browser abandons the export if the total changes or the collected rows contain duplicate keys.
- Restored the AI activity detail's input and output unit prices using the existing metadata response.
- TypeScript, lint for the changed files, the React production build, 18 unit tests, and 85 Chrome fixtures passed. The CoreService deletion endpoint was reviewed in source. A backend build and signed-in owner verification remain open.

### Follow-up parity changes

- Added authorized Configuration version New, View, Edit, and Save for version metadata and status. The owner assigns new content from an active default for the same customer, element, and schema, with the legacy empty JSON fallback. Existing saves use the scoped record and its expected update timestamp, and preserve content, schema, and object scope.
- Added common-scope Customer New and a first-administrator status and retry dialog. The browser uses separate Add and Save grants. Initial setup uses the existing immediate or queued path and can proceed without a valid licence under CONF-043. Existing-customer edits no longer start administrator setup. Retries reuse a customer-bound queue key. Data Management rejects Save and Move into the Security queue.
- Added authorized cleanup of equivalent Access Model grants. The Security owner rechecks the tenant, principal, element, grant IDs, delegated right, and current state in the save transaction. It retains one grant and soft-deletes redundant grants with the same right and state.
- Confirmed the Event Records scope decision. Search, detail, and exports remain bound to the signed-in tenant. Protected payload work remains in ReleaseTODO.
- TypeScript, lint for the changed React files, the production frontend build, and the 88-test Chrome regression run passed. The three new workflows also passed all 12 targeted cases across mobile portrait, short landscape, tablet, and desktop.
- CoreService and Data Management Debug builds passed with zero warnings and errors. Build verification did not exercise tenant data, queue delivery, or sign-in.

### Configuration version schema and object scope

- Added schema selection to existing version edits and user, role, and workgroup selection to New and to edits of empty versions. The Configuration owner validates schema ownership and content compatibility. Security supplies active object choices scoped to the signed-in tenant. Saved values stay on the server.
- CoreService Debug compiled with zero warnings and errors. TypeScript and the React production build passed. All four targeted Configuration fixtures passed, covering schema selection, exact object identifier submission, and scope locking for nonempty content.

### Protected Configuration writes and per-grant Access Model editing

- Added write-only JSON replacement. The owner validates the new value against its schema and keeps stored content out of browser responses. The endpoint excludes HTTP body logging and requires EF sensitive-data logging to be disabled. Configuration version content is excluded from entity-change events, while record and status metadata remain available.
- Matched Blazor's individual View and status Edit for grants attached to a conflicting tree row. The Security owner rechecks the selected grant's tenant, principal, element, delegated right, and expected state. Equivalent duplicate cleanup remains a separate confirmed action.
- CoreService and Data Management built in Debug with zero warnings and errors. TypeScript, scoped lint, the React production build, 18 unit tests, and all 101 Chrome fixtures passed. The new grant and Configuration fixtures covered mobile portrait, short landscape, tablet, and desktop.

## Shared Documents and Workflow acceptance on 26 November 2026

- User Edit opens the reusable Documents dialog with its existing scoped adapter. The dialog supports exact 64-bit document IDs, metadata, Refresh and multi-file selection with individual results.
- Workflow Inbox uses shared History and Transition dialogs. Workflow Service supplies and validates Complete and Cancel destinations. Open checks registered routes and page access before navigating.
- TypeScript, lint, the React production build, 18 unit tests and 82 Chrome fixture tests passed. Fixtures covered the shared dialogs on mobile portrait, short landscape, tablet and desktop, and exercised exact IDs, mixed upload outcomes and Complete and Cancel submission.

## Earlier verification before the live rollout

The route inventory found 31 legacy routes and 31 registered React routes. After switching to canonical routes, TypeScript, ESLint, 18 unit tests, 75 Chrome fixture tests, and the React production build passed. The 11 additional pages opened on mobile portrait, short landscape, tablet, and desktop. Vite resolved all 12 checked prefixes to their intended owners. The generated NGINX configuration passed `nginx -t`.

CoreService, JSON Object Service, Data Management Service, AIFramework Service, and Report Service built with zero warnings and zero errors.

React was listening on 5174. CoreService on 9100 and the independent owner ports were unavailable. Live integration verification requires the latest running builds and the owning services. No services were restarted and no database migrations or live writes were performed.

## Previous verification stage

- React TypeScript, ESLint, production build, and 17 unit tests passed.
- All 69 Chrome fixture tests passed. Customer Licence, Asset, and Event tests cover mobile portrait, short landscape, tablet, and desktop. The fixtures also exercise scoped Customer Licence maintenance, exact Asset IDs, and Event definition maintenance.
- The isolated CoreService build passed with zero warnings and zero errors. The running CoreService still uses its previous build. The new endpoints have pending live verification.

The [live verification log](core-live-verification.md) records earlier live results. This stage made no database migrations or live writes.

## Menu and action audit on 28 November 2026

The running local application opened all 31 registered Core routes in the Administrator session, including all 24 sidebar links and Agent Dashboard. Home and the seven account links also opened. The signed-in audit exercised searches, refreshes, record and confirmation dialogs, Customer CSV, User Documents, application switching and sign-out. The [live verification log](core-live-verification.md#signed-in-menu-and-action-audit-on-28-november-2026) records the action coverage, observed failures and remaining live checks.

The separate Chrome fixture run passed all 101 tests, including the four viewport sizes. The React production build and all 18 unit tests also passed.

The follow-up fixed text attachment preview and the Turkish Configuration, Notification and Workflow workgroup labels. The signed-in live retest passed for all four reported issues. Fourteen focused Chrome fixtures separately verified the preview and related navigation and Workflow paths, including responsive preview coverage. [Live retest details](core-live-verification.md#text-preview-and-turkish-label-retest)

## Standard Lucide icons

React renders the approved Lucide mappings for standard toolbar, form, dialog and navigation icons under WEB-065. Record View uses Eye. Administrator Setup, Configuration Versions and Schema, Queue Items, and Runtime Table Rows each have an icon for their action. A left arrow marks a return to the workspace, and an X marks dialog dismissal. DCP branding and domain-specific artwork are preserved.

TypeScript, ESLint, the React production build, and all 18 unit tests passed. The Chrome fixture for toolbar appearance verifies that a Lucide icon inherits the Blazor palette on hover. [Live verification status](core-live-verification.md#standard-lucide-icon-replacement)

Chrome fixtures covered routes, navigation, toolbars, grids, and reachable dialogs at 320 × 640, 568 × 320, 768 × 1024, and 1440 × 900. The first run passed 104 of 106 cases. Both remaining cases passed individually after the mobile navigation fixture was updated to use the current Configuration Management label and the mobile Access Model fixture was rerun after a browser page setup timeout.

The signed-in desktop retest verified the outline icons and DCP branding in the sidebar and header menus, User List and editor, Documents dialog, Customer Management and Agent Dashboard. [Signed-in observations](core-live-verification.md#signed-in-desktop-retest-on-28-november-2026)

The live mobile viewport retest covered signed-in User List and Customer Management at 320 × 640 and 568 × 320. Menus, toolbar actions, and dialogs were usable, and DCP branding remained visible. The live log records the 320 px viewport caveat for desktop scrollbars that reserve layout space. [Mobile retest](core-live-verification.md#signed-in-mobile-viewport-retest-on-28-november-2026)

Removing the fixed 320 px minimum from the body eliminated the page-level horizontal overflow when a vertical scrollbar reserves 15 px. The Chrome fixture reproduced a 320 px document in 305 px of available width before the fix and verified that the fixed document fits while the grid still scrolls. The signed-in retest confirmed the result on both mobile orientations. [Overflow retest](core-live-verification.md#retest-after-the-320-px-overflow-fix)

## AIFramework Prompt Execution

The React route and AIFramework browser operations implement the Administrator-only Text/Chat form for common customer 0. The form uses the active subscription's plan and lists its eligible provider/model pairs. Execute uses the established Text validation, dispatch and accounting path. The result shows the response, timing, input/output/total tokens, provider cost, customer charge and activity references. The source seeds grant the page and Execute action to Administrator. Total server time is measured through the event publication attempt. Prompt Execution waits for the activity timing update, then shows the same duration. A timing update failure is displayed separately from the prompt outcome.

Command Activity list, detail and the existing exports show stored total server time separately from model execution time. Dashboard averages continue to use model execution time. Execute Prompt uses a 60-second browser timeout through the shared HTTP client. Other operations retain the 20-second default.

## Agent Command and specialist assignments

Agent Command and Execution Detail use the same feature-level permission mapping pattern as User List and User Edit. The three page keys and five action keys are unchanged. Named handlers manage command and predecessor selection. Each review action pairs its operation with its grant and availability flag. TypeScript, scoped ESLint, the Vite build and all seven Agent browser fixtures passed. The fixtures checked responsive layouts at 390 × 844, 844 × 390, 768 × 1024 and 1440 × 900.

Execution Detail shows a file summary for completed Developer coding runs. Separate grants control Approve and merge, Reject and Push version branch. Seven Agent browser fixtures passed with mocked responses, including confirmation, rejection, conflict, missing grants and responsive layout checks. The page omits source contents. Task System integration is deferred.

The signed-in Development Administrator verified the three routes with existing records. Text and Coding switching, specialist options, execution metadata, completed and failed histories passed. No coding runs were available. Live assignment 1.2 remains skipped.

The common properties component owns the command type, agent and text controls. Coding mounts its own properties component for product, version, task and predecessor. The execution list and detail pages show assignment context and duration. The execution list uses a compact, unlabeled action column with a localized View icon button for each authorized row. Detail includes the submitted instructions, predecessor references, progress history and committed answer. Existing page and action grants apply. Task System integration remains deferred.

### Standard General Agent Command

The Agent Command, execution list, and execution details pages use the AgentService browser session route. The command form preserves its request ID for a retry of an unchanged draft. Execution details poll the persisted run, show history and the committed answer, and send Stop with the observed run revision. Configuration and Security migrations seed the pages and grant submit and stop to the common-customer Administrator.

AgentTask SDLC increment (2026-12-20). Agent Command has New Agent Task, Create Task, creator-scoped reopen by exact ID and a separate Start Analysis action. Start Analysis uses the existing signed Submit operation and preserves the task ID as a string. Stage review and guided Architecture and Development follow the existing task-linked run flow. The saved task now opens the shared Documents dialog with objectType and objectId, permits exact version selection, and submits the pinned inputs only when the operator starts Analysis. Run detail shows the committed pins and links to exact version downloads.

AgentTask Architecture (2026-12-20). Plan from this result opens a draft on Agent Command using the exact eligible Analysis run and result. The creator explicitly submits the Architect run under the same task. The Development stage and document attachments remain separate increments.

AgentTask stage review. Agent Execution Detail shows direct Analysis, Architecture and Development tabs for task-linked runs. The selected run opens its own stage. Earlier stages resolve through exact predecessor run and result IDs. Stage changes are read-only and use the existing routes.

AgentTask review layout. The active stage has its own bordered panel and a compact header with task identity, run identity, status and actions. Details shows the selected run metadata, instructions and history. Update plan opens a draft from the same Analysis result and keeps submission explicit.

Stage review compares recorded predecessor pairs with the latest committed task results and flags downstream stages as outdated. Update plan opens a draft against the latest Analysis and stays explicit. The selected tab labels the panel. Its summary shows bold Task ID, Run ID and Status labels.

Analysis and Architecture now use Do Analysis and Design Solution on their own tabs. A saved result adds (Update). Each action opens a draft for explicit submission.

Execution List shows the linked Agent Task ID when the creator-scoped response includes it, or an em dash when it is absent. The existing coding TaskId remains available to existing consumers. Offline checks covered linked, omitted and 64-bit IDs.

Development now opens an explicit Generate confirmation for the exact current Architecture run, result and Git revision. It submits a task-bound DeveloperAgent run using the existing AgentService command contract. The UI locks stale confirmations and preserves earlier stage results.
