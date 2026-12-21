# CoreService live verification

## My Preferences theme save on 10 December 2026

### Live CoreService

In the signed-in development workspace, the header toggle enabled dark mode with Theme set to System. Saving the unchanged My Preferences form showed the success notification and kept the workspace dark. Explicit theme changes were exercised with fixtures.

### Browser fixtures

Nine Chrome fixtures passed with mocked service responses. The checks covered unchanged saves in both navigation layouts, a save after changing rows per page, explicit Light and Dark saves, system-theme changes, and signed-in route and menu fit at mobile portrait, short landscape, tablet, and desktop sizes. The production build, TypeScript, lint for the changed files, and all 19 unit tests passed.

## Header dark-mode checks on 7 December 2026

The React production build, TypeScript, lint, 19 unit tests, and all 125 Chrome fixtures passed. The five theme fixtures covered both navigation layouts at mobile portrait, short landscape, tablet, and desktop sizes, along with keyboard switching, navigation and reload behavior, system-theme changes, a mocked My Preferences save, and dark toast rendering. The browser suite used mocked service responses. Signed-in verification against live CoreService remains open.

## Browser session time zone checks on 29 November 2026

The React production build, TypeScript, lint and 18 unit tests passed. Two Chrome fixtures passed using mocked CoreService responses. Sign-in with a UTC alias completed without a warning. My Preferences submitted `Turkey Standard Time`, kept that value in the form and applied `Europe/Istanbul` to the session. Home displayed 12:00 UTC as 3:00 PM. CoreService source review covered the sign-in, session restore and save responses. A CoreService build and signed-in verification against the owning service remain open.

## AIFramework repair verification status on 29 November 2026

Static configuration checks place AIFramework on port 9170 in the service settings, launch profiles, Vite and React NGINX proxy. Earlier signed-in checks covered the AI Framework Dashboard, AI Provider Dashboard and Command Activity search. Their recorded ports and outcomes describe those earlier runs.

The current signed-in Vite retest on port 5174 reached AIFramework on port 9170. The AI Framework Dashboard and AI Provider Dashboard rendered their empty states, and Command Activity rendered its filters and completed a search. The service logged 15 HTTP 200 responses across dashboard reads, activity lookups and search. Initial canceled reads returned HTTP 499 before the successful completions. The anonymous Text POST returned HTTP 401. The subsequent native bearer Text test returned HTTP 200 and a JSON string containing the requested SELECT projection. No SQL was executed. Read-only PostgreSQL checks matched activity 1, the period counters and provider capacity at 15 input and 12 output tokens. The captured host log omitted the fixture phrase. Both AI event definitions were inactive in local Development, and no matching event record was stored. R10 stays open for live delivery verification. ReleaseTODO B12 tracks the protected activity response and server-side redaction.

## Home summary and redacted detail review on 28 November 2026

### Home checks

The CoreService Debug build passed with zero warnings or errors. React production build, TypeScript and lint passed. Five Chrome fixtures passed. The focused Home case verified that Home displays the signed-in customer's name and the user's full name when the account display name differs. The four route fixtures covered mobile portrait, short landscape, tablet and desktop. These fixtures simulated owner responses. The isolated CoreService build still requires a signed-in local browser retest.

### Protected detail review

ReleaseTODO B12 remains open for the backend. The owner requirements and release record still await approved field lists and record scopes. React keeps the existing metadata views.

## CoreService Edit without Save retest on 28 November 2026

### Backend and fixture checks

CoreService Debug compiled with zero warnings and errors. The diff review confirmed that the five detail reads still require the editor page and an authorized list action. Common-customer restrictions for Event and Licence Edit, Customer tenant scope, and Customer Licence parent access and record matching remain enforced. Save endpoints and Save-dependent licence lookups retain their original grants.

Five Chrome fixtures used an authenticated common-customer session with Edit and editor access and without View or Save. Asset, Customer, Event, Licence and Customer Licence each loaded an existing record, displayed a read-only field, and omitted the Save button. The fixtures simulated owner responses.

### Signed-in checks

The isolated Debug build and the Chrome fixtures provide build and UI evidence. Signed-in verification against that build requires a local account with the five Edit grants, the corresponding page grants, the Customer Licences parent action, and no editor Save grants. The earlier Administrator session used broader grants and does not establish this result.

## Interaction audit retest on 28 November 2026

### Signed-in checks

The Turkish Administrator session in the VS Code integrated browser loaded the current React development build at `http://127.0.0.1:5174`. The React sign-in page returned HTTP 200 and a separate anonymous call to `/api/session` returned HTTP 401. The local CoreService and six direct browser owner ports were reachable.

| Surface | Observed result |
| --- | --- |
| Workflow Inbox | The explicit Query button was enabled after loading. Running the Active query returned the empty grid with the localized Workgroup column. The empty Inbox prevented live History, Open, and transition verification. |
| User Edit and Documents | The User List loaded current records. Selecting a user enabled Edit and the editor opened. Documents loaded the existing attachment and displayed its metadata. The Export menu showed XLSX, CSV and PDF. |
| Role Management and My Sessions | Role Management rendered live roles and the New action. My Sessions loaded its query and results. The Administrator had full access, so the read-only Role grant combination was exercised in the browser fixtures. |
| Runtime Tables and Agent Dashboard | Runtime Tables opened. Agent Dashboard loaded its registration list and displayed the empty result returned by Agent Service. |

Signed-in request status codes were outside the captured browser observations. The retest submitted no business writes and downloaded no live files. It sampled the changed flows and supplements the earlier signed-in route audit below. Populated Workflow actions, Report SQL execution, limited-grant owner behavior and Release/HTTPS remain pending.

### Fixture checks

The production build, TypeScript, lint and all 18 unit tests passed. The Chrome suite passed 107 cases in the full run. The four new Role cases passed on a focused rerun after their test selectors were corrected. The verified sizes were 320 × 640, 568 × 320, 768 × 1024 and 1440 × 900. The fixtures covered the read-only New and Edit forms, pager placement, selection reset, Workflow History state key, and a generated Documents CSV containing the exact 64-bit document ID and authorized metadata. The Chrome suite used mocked owner responses.

The React development server forwarded browser requests to CoreService on port 9100. These checks used a signed-in browser session and made no changes to application records.

| Screen | Observed failure | Root cause and fix | Live retest |
| --- | --- | --- | --- |
| UserEdit | `GET /api/userservice/getuser` returned 200, and the form displayed “İstek tamamlanamadı.” | CoreService serialized `gender` as a named enum. The shared contact schema now accepts named and numeric values and normalizes them to the form’s numeric values. | UserEdit loaded its fields. My Profile also loaded with the shared schema. |
| Customer list | `POST /api/customerservice/getcustomers` returned 400. | The controller’s request context registered the Configuration entity factory only. Evaluating the browser page grant requires the Security entity factory too. The controller now registers both when hosted with Security. | Passed. The list loaded a record and its edit form loaded all fields. |
| Customer type lookup | `GET /api/customerservice/getcustomertypessimple` returned 400. The customer type selector could not load. | Same request-context dependency as the Customer list. | Passed. The selector populated three customer types and the All option. |
| Licence list | `POST /api/customerservice/getlicences` returned 400. | Same request-context dependency as the Customer list. | Passed. Three licences loaded, and the selected licence opened with its application mappings table. |
| Role → Access Models | `POST /api/accessservice/getaccessmodels` returned 400 with “Operation failed.” | Several grants matched a single role and element. The tree now shows the affected elements as read-only, and the server rejects edits to them. Unambiguous grants remain editable under the existing permissions. | Passed. The tree loaded. A duplicate row disabled editing, and an individual unambiguous grant opened with its details. |

The live User list, New User and View User dialogs, User Roles link, User Role editor, User and Workgroup Access Model trees, Role editor, and Workgroup editor loaded successfully. The Role Users and Workgroup Users lists opened with no rows for the selected records. Both New Membership dialogs loaded their fields and lookups.

The rebuilt service also returned two Customer Licence records for the selected customer. The detail dialog opened and showed the licence fields and audit information. The live retest did not submit saves or deletes. No migrations were run.

## Canonical routes on the latest local builds

React was listening on 5174 and CoreService on 9100. The React origin returned the expected HTTP 401 for a session request without a browser cookie. The VS Code embedded browser showed a signed-in workspace.

| Owning service | Local port | Affected pages | Result |
| --- | ---: | --- | --- |
| Data Management | 9500 | Service Dashboard, Cache Items, Queue List, Runtime Tables | Each initial read returned HTTP 500 through Vite. No local listener was present. |
| JSON Object | 9130 | JSON Object Management | The type lookup returned HTTP 500 through Vite. No local listener was present. |
| Agent | 9800 | Agent Dashboard | The agent list returned HTTP 500 through Vite. No local listener was present. |
| AIFramework | 9920 | AI Framework Dashboard, AI Provider Dashboard, Command Activity | Each initial read returned HTTP 500 through Vite. No local listener was present. |
| Workflow | 9120 | Workflow Inbox | The inbox read returned HTTP 500 through Vite. No local listener was present. |
| Report | 9650 | SQL Client | The connection lookup returned HTTP 500 through Vite. No local listener was present. |
| Document | 9110 | User Edit document actions | No local listener was present. |

These failures occurred before reaching the respective services. Owning-service authentication and business responses remain unverified.

### Owning service startup retest

Document (9110), Workflow (9120), JSON Object (9130), Data Management (9500), Report (9650), and AIFramework (9920) started from their existing entry points using temporary executable builds and the checked-in development settings. React and CoreService retained their running processes. A direct read against Document and read requests through Vite against the other five services returned HTTP 401 without a session. This confirms HTTP reachability. Signed-in operation results still require verification.

Agent Service (9800) stopped during startup. PostgreSQL returned `42P01` when startup tried to read `agent.agentobjects` from the configured database. Vite still returned HTTP 500 for the Agent list route. No migrations were run.

## Signed-in retest on 26 November 2026

Agent Service was excluded from this retest. The browser checks used the existing signed-in administrator session. No live saves, deletes, permission changes, or migrations were performed.

### Stage 1 — Independent services

| Pages | Signed-in result | Follow-up |
| --- | --- | --- |
| Service Dashboard, Cache Items, Queue List, Runtime Tables | Data Management returned HTTP 401 to the page's protected read. Each page displayed “İstek tamamlanamadı.” | Data Management accepts a signed bearer token and does not validate the opaque browser session cookie. |
| JSON Object Management | JSON Object returned HTTP 401 for `getjsonobjecttypessimple`. | Same authentication boundary. |
| Workflow Inbox | Workflow returned HTTP 401 for `getworkflowinbox`. | Same authentication boundary. |
| SQL Client | Report returned HTTP 401 for `connections`. No SQL was submitted. | Same authentication boundary. |
| AI Framework Dashboard, AI Provider Dashboard, Command Activity | Each route displayed “Erişim reddedildi” before calling AIFramework. | CoreService returned positive grants for the three pages and `AIFrameworkWebUI`, but omitted its parent `AIFrameworkGroupModule`. The workspace requires a complete branch for top-level routes. |
| User Edit document action | The button was missing despite a direct grant to `WebObjectDocuments` and the User Edit view action. | Fixed in Stage 4. |

Previously a 401 from one owning service cleared the entire React session. React now asks CoreService for the authoritative session status before clearing it and combines overlapping checks. The focused Chrome fixture passed. The live browser kept its active session while displaying the individual request failure.

### Stage 2 — Asset, Event, Notification, and Configuration

| Pages | Signed-in result |
| --- | --- |
| Asset List and Asset Dashboard | Asset list, type lookup, and type counts returned HTTP 200. |
| Event List and Event Record Search | Event list, search choices, and the manual read-only event search returned HTTP 200. |
| Event Dashboard | HTTP 400. The backend log identified a missing `PostgresEventEntityManager` factory in the Event request context. EventController now registers the existing datasource factory when available. The CoreService build passed. A signed-in retest against the rebuilt process is pending. |
| Notification Template List and Notification List | Both list requests returned HTTP 200. |
| Configuration Element Type List, Element List, and Element Tree | Type, element, and lookup requests returned HTTP 200. |

### Stage 3 — Security, customers, and licences

User List search loaded live rows. User View opened, and the User List's Roles and Access Models buttons opened their respective dialogs for the selected user. The scoped User Roles, Access Models, Role Users, Workgroup Users, and Customer Licences pages opened and issued successful reads. Role List, Workgroup Tree, Customer List, and Licence List also loaded successfully.

### Stage 4 — Document Service

The workspace dropped the shared `WebObjectDocuments` form from its navigation graph because the form's parent was absent. User Edit now checks the direct shared form grant and still requires the existing User Edit action grant. This matches the owning backend's authorization check. The signed-in dialog loaded its document list. The CoreService browser endpoint and the downstream Document Service operation both returned HTTP 200. The live check submitted no uploads or deletes.

### Automated verification

The full Chrome fixture suite passed all 76 cases after the session fix. After the Document permission fix, five focused Chrome cases passed against the final React build, covering session revalidation and the User Edit document dialog at four viewport sizes. The React production build, TypeScript, ESLint, and all 18 unit tests passed. CoreService compiled the Event Dashboard change with zero errors and zero warnings.

## Owning service session validation and final signed-in retest

### Stage 1 — Session validation and restart

CoreService restarted on port `9100`. Data Management, Workflow, JSON Object, Report, and AIFramework were rebuilt with owner-side browser authentication. Each owning service validates the cookie and required CSRF through the existing Security session authority and handles its own business request. Internal bearer callers keep the bearer path. User Edit's existing scoped Document integration remains covered by the Document retest above. Agent Service was excluded.

The private validation endpoint is reachable only via loopback and requires a server-held key. Its responses bypass the normal request and response body logger. The browser receives no bearer credentials. The development hosts use `BrowserSession__Origin=http://127.0.0.1:5174` and `BrowserOwnerSession__Authority=http://127.0.0.1:9100`. CoreService and the owning hosts obtain the same `BrowserOwnerSession__Key` from server-only configuration. The owner operation allowlist and existing page/action grants control what the browser can call.

The current Queue Item and Runtime Table Row permission model assigns New and Edit to the list and Save to the editor. The browser save operations require the editor's Save grant and retain the existing list scope. Signed-in saves with the corrected grant mapping remain unverified.

Negative live checks returned HTTP 401 for anonymous owner access, HTTP 403 for a bearer on the browser authority and for cross-origin requests, and HTTP 404 for the private endpoint without its key and an unlisted AI operation.

### Stage 2 — AI module grant

The database transaction added one `AIFrameworkGroupModule` Execute row for the existing `Administrator` role (`accessmodels.id = 1548`). The signed-in workspace displayed the AI Framework module after a reload. The matching seed row was added for future database initialization. No migrations were run.

### Stage 3 — Live results

| Pages | Result |
| --- | --- |
| Event Dashboard | The rebuilt CoreService returned HTTP 200 and the charts opened. |
| Service Dashboard, Cache Items, Queue List, Runtime Tables | Data Management returned HTTP 200. The service dashboard analytics also returned HTTP 200 from Event. |
| JSON Object Management | The type and schema lookups and a non-CMS object search returned HTTP 200. |
| Workflow Inbox | The owning request returned HTTP 200. Fixed the untranslated Complete and Object ID labels and verified the Turkish text in the browser. |
| SQL Client | Report returned HTTP 200 for the connection lookup. The configured allowlist is empty, so execution was unavailable in this environment. |
| AI Framework Dashboard, AI Provider Dashboard, Command Activity | One initial dashboard call returned HTTP 400 due to concurrent writes in the shared PostgreSQL datasource cache. The cache now synchronizes initialization and clearing. After restarting AIFramework with the fix, all 15 completed requests across the dashboards, lookups, and command activity search returned HTTP 200. |

The final pass used live reads. It did not submit SQL, business mutations, or document changes. All 18 React unit tests, TypeScript, ESLint for the touched page, and the React production build passed.

## Retest against project Debug executables

The signed-in browser visited all 31 migrated routes, including Agent Dashboard, and eight shared pages. React was listening on `5174`. CoreService, Workflow, JSON Object, Data Management, Report, SocketMessage, Agent, and AIFramework were running as project Debug executables. Document Service had no listener on `9110` when the checks ran.

| Pages | Result |
| --- | --- |
| Asset, Event, Notification, Configuration, Security, Customer, and Licence routes | Twenty CoreService routes loaded without a visible request error. Event Dashboard and the read-only Event Record search returned HTTP 200. User View opened, and its Roles and Access Models links opened their dialogs. |
| Shared signed-in pages | Home, Profile, Preferences, Sessions, Change Password, Contact, Licence, and About opened without a visible request error. |
| Service Dashboard, Cache Items, Queue List, Runtime Tables | Data Management returned HTTP 403 to all four signed-in reads. |
| JSON Object Management, Workflow Inbox, SQL Client | JSON Object, Workflow, and Report each returned HTTP 403 for the initial lookup or list. |
| AI Framework Dashboard, AI Provider Dashboard, Command Activity | The AI module and all three routes opened. AIFramework returned HTTP 403 to their reads. |
| Agent Dashboard | `getagentsinfo` and `getagentscountbytype` returned HTTP 401. The Debug Agent host was listening on `9800`. Agent Service has no browser-session owner registration. |
| User Edit → Documents | The dialog opened. CoreService returned HTTP 400 after logging that Document Service was inaccessible. No process was listening on `9110`. |

The five independent services returning HTTP 403 have neither `BrowserSession:Origin` nor `BrowserOwnerSession:Authority` in their copied Debug appsettings. The earlier successful temporary launches supplied those settings and the shared key at process start. The test did not change configuration, restart any service, or submit writes.

After Document Service started from its Debug executable on `9110`, the signed-in User Edit → Documents retest loaded the grid. Both CoreService and Document Service logged HTTP 200 for `getobjectdocuments` at 17:45 local time. The other service failures were outside this retest.

## Debug browser session configuration fix

Added the local React origin and CoreService session authority to the six owning services' Development appsettings. CoreService and these six Debug projects use the shared `.NET` user-secrets ID `DCPCoreX.Debug.BrowserOwnerSession`. The local account's user secrets store supplies `BrowserOwnerSession:Key` to all seven hosts, so launching the Debug executables directly no longer requires injecting the key into each process. Release builds do not include that user-secrets ID.

Agent Service now uses the same browser-session validation for its Dashboard list and count operations. Both require `WebAgentDashboard` for the common customer. A browser request to the unlisted Agent save endpoint returned HTTP 404 before reaching the controller.

CoreService and the six owning services rebuilt and started from their project Debug folders. CoreService's private validator returned HTTP 404 without the key and HTTP 401 with the key and an invalid session. All six owning services returned HTTP 401 for a deliberately invalid browser session, which confirms that they reached session validation through their Debug settings.

After a fresh sign-in, all 11 previously failing routes loaded without request errors. The owning service logs confirmed HTTP 200 for both Agent Dashboard reads, all four Data Management reads, Workflow Inbox, the JSON Object lookups and search, the Report connection lookup, and the three AIFramework pages including the command activity search. These were read-only checks. No SQL was executed.

## ServiceUser JWT replaces the shared key

The six owners now authenticate to CoreService's loopback-only validator with their existing ServiceUser JWT. CoreService validates the signed JWT and checks that its service-qualified username matches the owner of the allowlisted operation. It then validates the separate browser session, CSRF where applicable, and user permissions. The owner executes the operation under the signed-in user's identity.

Removed the extra key from the local .NET user-secrets store and the temporary launch copy. The private endpoint returned HTTP 404 for an anonymous request, a malformed bearer JWT, and the former key. The six Debug executables reached session validation and returned HTTP 401 for a deliberately invalid browser session.

All 11 affected pages passed a fresh signed-in read-only retest. The owning logs confirmed HTTP 200 for Agent Dashboard's list and count, four Data Management reads including a Queue List refresh, Workflow Inbox, JSON Object lookups and search, the SQL connection lookup, and the AI dashboards and Command Activity search. SQL Client reported an empty browser connection allowlist, so no SQL execution was tested. CoreService and the owning Debug services were left running.

## Licence maintenance

On the newer CoreService build, the signed-in Licence list returned three records. The edit form loaded the selected Licence’s existing application mapping and seven application choices. The New Licence form kept Add Application disabled before the first save. The Delete confirmation opened and was cancelled. The live check submitted no writes. Chrome fixtures cover creating a Licence, saving its mappings, rejecting duplicate choices, and deleting the Licence.

## Shared Documents and Workflow retest on 26 November 2026

React and nine application services were rebuilt and restarted. Workflow Service initially received HTTP 502 from the gateway during its startup authentication. After CoreService became reachable through the gateway, restarting Workflow succeeded and all nine service ports were listening.

After sign-in through React on port 5174, User Edit opened Documents and Refresh loaded the grid. CoreService and Document Service both recorded HTTP 200 for the list operation. Workflow Service returned HTTP 200 for the signed-in Inbox, including the All status filter. The live Inbox had no work items. Batch uploads and Complete and Cancel were exercised with fixtures. Live writes, populated workflow targets, SQL execution and Release/HTTPS are still unverified.

## Route and action comparison on 27 November 2026

No live service checks were run for the changes from this comparison. Chrome fixtures verified that Customer List CSV contains the signed-in tenant's rows, Event Records CSV spans multiple API result pages with the same filters, and Configuration version Delete submits the selected version and element IDs after confirmation, then refreshes the list. The fixture mocked CoreService. The scoped Configuration deletion endpoint and the new exports still need signed-in owner verification.

Backend work for protected payload responses remains in ReleaseTODO B12. No protected content was added to the browser responses in this pass.

The follow-up Chrome fixtures verified new Customer creation, the administrator status and retry dialog, Configuration version New and Edit without protected content in the request, and confirmation and submission of equivalent-grant cleanup. Each workflow was exercised in mobile portrait, short landscape, tablet, and desktop. The fixtures mocked owner responses. CoreService and Data Management compiled in Debug. Signed-in provisioning, Configuration version writes, and authorization and persistence for grant cleanup still need live verification.

Final code verification covered all 101 Chrome fixtures. Configuration fixtures verified schema changes, object-scope changes with write-only replacement, and an empty replacement field on reopen. Access Model fixtures verified that editing a conflicting grant submits the selected grant ID and status. These fixtures mocked owner responses. CoreService and Data Management Debug builds passed. Live persistence, authorization and log redaction were not exercised.

## Signed-in menu and action audit on 28 November 2026

The Turkish Administrator session in the VS Code integrated browser opened all 24 Core sidebar links, the seven other registered Core routes through their direct URLs, and all eight shared signed-in pages. The seven direct routes covered Configuration Element Types, Configuration Elements, User Roles, Role Users, Workgroup Users, Access Models and Customer Licences. Sign-out redirected to sign-in. The password-recovery help link displayed administrator instructions and returned to sign-in.

| Owning capability | Live browser observations |
| --- | --- |
| Security and Configuration | User search and refresh worked. User New, Edit, View, Delete confirmation, Roles and Access Models opened. Role and Workgroup membership and access-model dialogs opened. Configuration Versions returned a row, and New, View, Edit and Delete confirmation opened. The replacement JSON field was empty on Edit. Customer New, administrator setup status and scoped Licences opened. Customer CSV saved with the same single row and five columns shown in the grid. Licence Edit opened. |
| Asset, Event and Notification | Asset List and Dashboard opened. Asset refresh completed. Event definitions returned rows and the selected Event's Notifications dialog opened. Event Records search completed with zero rows for both the default dates and a one-month window. Notification List and Template List returned rows. New and Edit opened for both. |
| Data Management and Agent | Service Dashboard rendered the live registration table. Cache and Queue refreshes returned empty grids. The Cache Clear confirmation opened and was cancelled. Runtime Tables returned a populated table. Rows, New and View opened. Agent Dashboard loaded the list and counts and refreshed to zero records. |
| Document, Workflow, Report, JSON Object and AIFramework | User Edit Documents listed the existing attachment and refreshed. Download saved a 4,013-byte file. Workflow Inbox loaded with both Active and All filters. Report rendered its connection-availability message. JSON Object search completed and enabled New. Both AI dashboards rendered their empty states, and Command Activity displayed its search filters and empty results. |

| Failure or limitation | Observed result |
| --- | --- |
| Documents Preview | The text attachment exposed an enabled Preview action. Clicking it displayed “Bu özellik şu anda kullanılamıyor.” The implementation supports JPEG, PNG, GIF and PDF previews. Download was available for the text attachment. |
| Turkish localization | The Configuration Management and Notification Management submenu headings displayed English in the Turkish workspace. Workflow Inbox also displayed the column label “Group.” |
| Applications | AI Data Analytics and Collaboration switched to Home with an empty sidebar. Service Dashboard showed both corresponding services as unregistered. Switching back to DCP Core restored its sidebar. |
| SQL execution | The Report connection lookup completed. The application reported that no browser report connection was configured and kept Run disabled. |
| Actions requiring records or submissions | Workflow History and transition actions, Queue Items, Cache value detail and populated Event Records export could not be verified with the data returned. Live saves, delete submissions, permission changes, customer setup retry, uploads and password changes were not submitted. |

Live outcomes above are based on rendered responses through the running React proxy. Per-action HTTP statuses were not captured. Separately, the production build, TypeScript and all 101 Chrome browser fixtures and 18 unit tests passed. The browser fixtures use mocked services and include mobile portrait, short landscape, tablet and desktop coverage.

### Text preview and Turkish label retest

Reloaded the running React app on port 5174 in the Turkish Administrator session. User Edit → Documents → Preview opened the existing `Notes.txt` attachment and rendered its text. Escape closed the preview and returned to the Documents list. The sidebar displayed **Yapılandırma Yönetimi** and **Uyarı Yönetimi**, and both groups expanded to show their links. Workflow Inbox loaded and displayed **Çalışma Grubu** as its workgroup column header. Live service results were observed in the browser.

Separately, all 14 focused Chrome fixtures passed, including text preview on mobile portrait, short landscape, tablet and desktop. The preview cases used the browser download contract's octet-stream MIME type and verified that HTML-like content remains literal, long lines wrap, the dialog scrolls, and Close stays reachable. The production build, TypeScript, targeted ESLint and all 18 unit tests passed.

### Standard Lucide icon replacement

The React development origin on port 5174 was listening, and CoreService and the local independent owners had no listeners on their configured ports. Signed-in service verification was unavailable for the icon replacement. Browser fixtures used mocked owner responses. This change did not alter the service routes or action handlers.

#### Signed-in desktop retest on 28 November 2026

After the local services were started, the existing Turkish Administrator session in the VS Code integrated browser rendered these screens against the running backend.

| Surface | Observed result |
| --- | --- |
| Workspace navigation | The sidebar page icons aligned consistently with their labels and followed the purple hover and white selected states. The application picker and account menu opened with their new outline icons. The DCP wordmark, footer, and purple palette remained visible. |
| User List and editor | Live rows loaded. Selecting a row enabled Edit, Delete and View. New and Edit opened their dialogs. Save and the dialog X were visually distinct from the list toolbar's return arrow. Dialogs closed without submitting changes. |
| User Edit Documents | The live attachment list loaded. Refresh, Preview, Download and the dialog Close icon were visible and aligned. |
| Customer Management | The live list loaded. The FileDown icon opened the XLSX, CSV and PDF options. The distinct Administrator Setup icon opened the live setup status dialog. |
| Agent Dashboard | Refresh and Close used the same glyphs as the other page toolbars. Refresh completed and the service returned the empty state with zero agents. |

These observations cover representative desktop screens and live responses rendered by React. Per-request HTTP statuses and mobile live layouts were not inspected. Prior Chrome fixtures cover the four responsive sizes. No records were saved or deleted, no setup retry was submitted, and no files were exported.

#### Signed-in mobile viewport retest on 28 November 2026

The existing Turkish Administrator session in the VS Code integrated Chromium browser loaded the live User List and Customer Management in same-origin viewports at 320 × 640 and 568 × 320 CSS pixels. Both showed records returned by the running backend. Per-request HTTP statuses were not captured.

- The drawer, application picker, and account menu opened at both sizes. The landscape account menu scrolled to its last entries. The DCP wordmark, footer, purple headers, and selected navigation styling remained visible.
- Toolbar icons and labels wrapped together. Customer Export showed XLSX, CSV and PDF at both sizes. Both Customer grids scrolled horizontally inside their grid containers.
- New User showed Save and Close, with the header X still visible after scrolling the form body at both sizes. Administrator Setup showed live status and closed with the header X in both viewports.
- With page scrollbars configured to reserve no layout space for the mobile simulation, document scroll width matched viewport width on both tested pages. With the desktop renderer's reserved scrollbar, a 320 px frame had 305 px available for the document and showed 15 px of page-level horizontal overflow. The 568 px frame had no page-level horizontal overflow with either setting.

No physical handset was used. No saves, deletes, provisioning retries, or exports were submitted.

#### Retest after the 320 px overflow fix

The shared body style now follows the available document width. In the signed-in Chromium session, User List and Customer Management had matching available and document scroll widths with the real desktop scrollbars present: 305 px at 320 × 640 and 553 px at 568 × 320. The Customer grid scrolled independently to reveal its rightmost columns at both sizes. The drawer retained the DCP wordmark, footer, and purple theme. The account and Export menus fit, and the New User dialog scrolled with its Lucide close control still reachable.

The live retest used the running backend and made no record changes. No physical handset was used.

## AIFramework Prompt Execution

Local PostgreSQL contains the four nullable activity metadata columns and the page and Execute grants for the Administrator role in customer 0. Signed-in browser coverage remains pending for menu visibility, direct navigation denial, provider/model selection, successful and failed execution, activity linking and responsive layout. Verify that the displayed total matches the saved activity duration and that a timing save failure does not repeat the provider call. No prompt was submitted to a provider during implementation.

The focused HTTP suite reproduced the timeout for a simulated 25-second Execute Prompt before the timeout change. Afterward the same fixture passed, and the standard AIFramework request still timed out at 20 seconds. This used simulated time and a fixture response. Live provider timing and the activity report readback remain unverified.

## Agent Command and specialist assignments

The UI style update was checked offline with seven passing Agent browser fixtures. Mock responses covered submission, retry, stopping, predecessor selection, review confirmations, unavailable actions and denied access. No live checks or repository operations were performed for this update. The earlier Development observations below are unchanged.

Run 21 completed with result acknowledgement before the manual review extension. The new compiled Git reader returned one added file for the stored commits. Development has three Administrator page actions. Signed-in verification of the new page controls awaits deployment of AgentService, WebApplication and the web client. No live review, merge or push was performed.

Live Development read-only check with the signed-in Administrator passed. Agent Command opened in Text mode. Coding showed all four specialists, DCPCoreX and version 1.0. Architect, Developer and Tester showed the expected predecessor roles. Switching back to Text removed coding fields. Execution List returned 18 runs. Details for run 18 showed the instructions, answer and eight history entries including result acknowledgement. Run 3 showed UnsupportedQuery and the failed event. Refresh and return navigation worked. No coding runs were available for populated handoff or Git evidence checks. No command was submitted or stopped. Live Codex assignment 1.2 remains skipped.

The signed-in Administrator verified the compact View column in desktop Chrome. The final column had a blank header and an eye icon with the localized button name and tooltip. The first row opened Run 27 and Chrome returned to the list.

18 December 2026. The production web build, TypeScript check, scoped lint and four Chrome Playwright fixtures passed. Mocked AgentService responses exercised all four specialist requests, mode switching, task validation, Developer to Tester selection, exact identifiers, failed-response retry, history, duration, Stop and denied access. The command form and the three existing routes were checked for viewport overflow at 390×844, 844×390, 768×1024 and 1440×900. The AgentService build passed. These fixtures did not exercise the live services. No live command was submitted.

### Standard General Agent Command

The web production build, TypeScript check, and three focused Edge fixtures passed. The fixtures cover reuse of a request key after a failed submission, exact run IDs and revisions, Stop racing with a committed answer, denial without Administrator grants, and display of the stored reason when an outcome remains unconfirmed. The three routes stayed within the viewport at mobile portrait, short landscape, tablet, and desktop sizes. The fixtures simulate AgentService responses.

The Configuration and Security page migrations were applied to local dcpcore. The local Executor installation is configured for port 9195. The remaining development verification in AG-27 needs evidence from one actual queue-to-Executor run with a controlled AIFramework response and a committed answer returned through the UI.

AgentTask Documents offline fixture. The shared dialog listed a saved task's collection with an ID above JavaScript's safe integer range. Selecting an older version and uploading a replacement preserved the selected pin. Analysis submitted the exact version and digest only after an explicit click. Live browser, service and database verification remain pending.

AgentTask (2026-12-20). The Development Administrator reached Agent Command and opened the localized New Agent Task form. The running Development stack returned Not Found for Create Task, so live persistence and Analysis were not verified. The updated AgentService and WebApplication built in isolated directories. Three focused Chrome fixtures passed: create/reopen/separate Analysis with an ID above JavaScript safe integer range, standalone text replay and specialist handoff. The task fixture checked mobile portrait, short landscape, tablet and desktop layouts.

AgentTask live (2026-12-20). On the restarted Agent-focused Development stack, Administrator created and reopened Task 1, then explicitly started Analysis Run 22. AgentService stored the task link and the Executor acknowledged the committed result. Plan from this result opened a review draft without submitting. Submit Plan admitted Architecture Run 23 under Task 1. The persisted predecessor pair matches Analysis Run 22 and its committed result. Architecture Run 23 completed with a committed result and Executor acknowledgement in Development. Two focused Chrome fixtures covered the task-aware handoff and standalone specialist compatibility. No migration ran.

AgentTask tabs verified in visible Chrome as Administrator. On Task 1, Architecture Run 23 opened by default, Analysis showed the saved output from Run 22, and Development showed that no run is recorded. Architecture was left selected. Generate was not submitted. Type checking, the Vite build and three focused Chrome fixtures passed.

AgentTask stage layout verified in visible Chrome as Administrator. Task 1 Architecture and Analysis showed a separate result panel with header actions. Details opened the Architecture metadata. Update plan opened a draft tied to Analysis Run 22 and showed the requested changes field. No new run or Generate was submitted.

Task 1 outdated verification. A visible Chrome session signed in as Administrator and explicitly started a controlled Analysis Run 24. After completion, the Architecture tab for Run 23 showed Outdated. Its original Analysis Run 22 predecessor, plan result and revision remained intact. Update plan opened a draft for Run 24. No Plan Update or Generate was submitted. Focused Chrome fixtures verified that newer Analysis and Architecture results flag downstream stages, including a Development result represented by fixture data.

In regular Chrome as Administrator, Task 1 showed Analiz Et (Güncelle) for Run 26 and Çözümü Tasarla (Güncelle) for Runs 23 and 27. The old design remained visible as outdated. Both actions opened drafts, with the design draft using Analysis Run 26. No live submission was made. Three mocked browser cases, the frontend type check and the build passed.

Development Generate was verified offline only. The jsdom fixture checked the exact reviewed Architecture binding, explicit submission and a stale draft. No live Generate or Chrome verification was performed.
