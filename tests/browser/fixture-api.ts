import { expect, type Locator, type Page } from '@playwright/test';

export const future = '2099-01-01T00:00:00Z';
export const signedIn = {
  userId: 7, customerId: 1, userName: 'ada', displayName: 'Ada Lovelace', language: 'en-US', timeZone: 'UTC',
  isLimitedSession: false, expireAtUtc: future, idleExpireAtUtc: future, csrfToken: 'fixture-session',
};
export const preferences = {
  userId: 7, photo: null, displayName: 'Ada Lovelace', language: 'en-US', timeZone: 'UTC',
  twoFactorAuthentication: false, saveAndCloseBehaviour: true, sessionTimeoutAsSeconds: 1200,
  defaultApplicationId: 10, defaultPageId: 0, notifyBeforeSessionClosedAsSec: 60,
  theme: 'Light', menuCollapsed: false, menuPosition: 1, rowsPerPage: 20, gridPagerPosition: 'Bottom',
};
export const node = (elementId: number, parentElementId: number, keyName: string, elementTypeKeyName: string,
  visible = false, elementName = keyName) => ({
  elementId, parentElementId, keyName, elementTypeKeyName, elementName, listOrder: elementId,
  accessRight: 1, isApplication: elementTypeKeyName === 'Application', elementContent: JSON.stringify({ isMenuVisible: visible }),
});
export const elements = [
  node(10, 0, 'CoreApplication', 'Application', false, 'Core Application'),
  node(11, 10, 'SecurityWebUI', 'WebUIModule', false, 'Security'),
  node(12, 11, 'WebUserList', 'WebForm', true),
  node(13, 11, 'WebUserEdit', 'WebForm'),
  node(14, 12, 'WebAddUser', 'WebFormAction'),
  node(15, 12, 'WebViewUser', 'WebFormAction'),
  node(16, 12, 'WebEditUser', 'WebFormAction'),
  node(17, 12, 'WebDeleteUser', 'WebFormAction'),
  node(18, 13, 'WebSaveUser', 'WebFormAction'),
  node(19, 12, 'WebExportUsers', 'WebFormAction'),
  node(20, 841, 'WebObjectDocuments', 'WebForm'),
  node(21, 13, 'WebViewObjectDocument.UserEdit', 'WebFormAction'),
  node(22, 13, 'WebAddObjectDocument.UserEdit', 'WebFormAction'),
  node(23, 13, 'WebDeleteObjectDocument.UserEdit', 'WebFormAction'),
  node(24, 11, 'WebUserRolesList', 'WebForm'),
  node(25, 11, 'WebAccessModelTreeList', 'WebForm'),
  node(26, 12, 'WebListUserRoles', 'WebFormAction'),
  node(27, 12, 'WebListUserAccessModels', 'WebFormAction'),
  node(28, 11, 'WebRoleList', 'WebForm', true),
  node(29, 11, 'WebRoleUsersList', 'WebForm'),
  node(30, 28, 'WebListRoleUsers', 'WebFormAction'),
  node(31, 28, 'WebListRoleAccessModels', 'WebFormAction'),
  node(32, 11, 'WebWorkgroupTreeList', 'WebForm', true),
  node(33, 11, 'WebWorkgroupUsersList', 'WebForm'),
  node(34, 32, 'WebListWorkgroupUsers', 'WebFormAction'),
  node(35, 32, 'WebListWorkgroupAccessModels', 'WebFormAction'),
  node(36, 11, 'WebRoleEdit', 'WebForm'),
  node(37, 28, 'WebViewRole', 'WebFormAction'),
  node(38, 11, 'WebWorkgroupEdit', 'WebForm'),
  node(39, 32, 'WebViewWorkgroup', 'WebFormAction'),
  node(40, 25, 'WebSaveAccessModels', 'WebFormAction'),
  node(41, 28, 'WebAddRole', 'WebFormAction'),
  node(42, 28, 'WebEditRole', 'WebFormAction'),
  node(43, 28, 'WebDeleteRole', 'WebFormAction'),
  node(44, 36, 'WebSaveRole', 'WebFormAction'),
  node(45, 32, 'WebAddWorkgroup', 'WebFormAction'),
  node(46, 32, 'WebEditWorkgroup', 'WebFormAction'),
  node(47, 32, 'WebDeleteWorkgroup', 'WebFormAction'),
  node(48, 38, 'WebSaveWorkgroup', 'WebFormAction'),
  ...(['UserRole', 'RoleUser', 'WorkgroupUser'] as const).flatMap((member, index) => {
    const editor = 49 + 6 * index;
    const list = [24, 29, 33][index];
    return [
      node(editor, 11, 'Web' + member + 'Edit', 'WebForm'),
      ...['Add', 'Edit', 'View', 'Delete'].map((action, offset) => node(editor + offset + 1, list, 'Web' + action + member, 'WebFormAction')),
      node(editor + 5, editor, 'WebSave' + member, 'WebFormAction'),
    ];
  }),
  node(70, 10, 'ConfigurationWebUI', 'WebUIModule', false, 'Configuration'),
  node(71, 70, 'WebCustomerList', 'WebForm', true),
  node(72, 70, 'WebCustomerLicenceList', 'WebForm'),
  node(73, 70, 'WebLicenceList', 'WebForm', true),
  node(74, 71, 'WebListCustomerLicences', 'WebFormAction'),
  node(84, 70, 'WebLicenceEdit', 'WebForm'),
  node(85, 73, 'WebViewLicence', 'WebFormAction'),
  node(86, 70, 'WebCustomerLicenceEdit', 'WebForm'),
  node(87, 72, 'WebViewCustomerLicence', 'WebFormAction'),
];

export const documentName = 'Document'.repeat(65) + '.png';
const fixturePng = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/R2sAAAAASUVORK5CYII=';
const userRow = { id: 8, userName: 'grace', nameSurname: 'Grace Hopper', email: 'grace@example.test', isActive: true };
const membership = { id: 41, isPrimary: true, startDate: '2025-07-01T00:00:00Z', endDate: null, isActive: true };
export const membershipFixtures = [
  { service: 'userservice', stem: 'userrole', idKey: 'userRoleId', parentKey: 'userId', parentId: 8,
    otherKey: 'roleId', firstOther: 9, secondOther: 91, secondName: 'Audit Role', nameKey: 'roleName', firstName: 'Operations',
    choiceOperation: 'getusernotassignedroles', route: '/userroleslistpage?userId=8', field: 'Role', noun: 'Role membership' },
  { service: 'roleservice', stem: 'roleuser', idKey: 'roleUserId', parentKey: 'roleId', parentId: 9,
    otherKey: 'userId', firstOther: 8, secondOther: 7, secondName: 'Ada Lovelace', nameKey: 'userName', firstName: 'Grace Hopper',
    choiceOperation: 'getrolenotassignedusers', route: '/roleuserslistpage?roleId=9', field: 'User', noun: 'Role membership' },
  { service: 'workgroupservice', stem: 'workgroupuser', idKey: 'workgroupUserId', parentKey: 'workgroupId', parentId: 10,
    otherKey: 'userId', firstOther: 8, secondOther: 7, secondName: 'Ada Lovelace', nameKey: 'userName', firstName: 'Grace Hopper',
    choiceOperation: 'getworkgroupnotassignedusers', route: '/workgroupuserslistpage?workgroupId=10', field: 'User',
    noun: 'Workgroup membership' },
] as const;
const userDetail = { ...userRow, gender: 'Female', birthDate: '1906-12-09T00:00:00', phone: '5550123456',
  countryId: 1, countryRegionId: 0, cityId: 2, isBlocked: false, isSingleUsablePassword: false, isDeleted: false };

export const ownerRoutes = [
  ['WebServiceDashboard', '/servicedashboard', 'Service dashboard', 'servicemanagement/getservicelist'],
  ['WebCacheItemList', '/cacheitemlistformpage', 'Cache items', 'cacheservice/getallitems'],
  ['WebQueueList', '/queuelistformpage', 'Queues', 'queueservice/getqueuelist'],
  ['WebTableList', '/tablelistformpage', 'Runtime tables', 'memorytableservice/gettablelist'],
  ['WebJsonObjectList', '/jsonobjectlistpage', 'JSON object management', 'jsonobject/getjsonobjecttypessimple'],
  ['WebAgentDashboard', '/agentdashboard', 'Agent dashboard', 'agent/getagentsinfo'],
  ['WebAIFrameworkDashboard', '/aiframeworkdashboard', 'AI framework dashboard', 'aiframework/querycommandactivitykpisummary'],
  ['WebAIProviderDashboard', '/aiproviderdashboard', 'AI provider dashboard', 'aiframework/queryproviderdashboardkpisummary'],
  ['WebAICommandActivityList', '/aicommandactivitylist', 'AI command activities', 'aiframework/getproviderssimple'],
  ['WebWorkflowInbox', '/workflowinboxpage', 'Workflow inbox', 'workflow/getworkflowinbox'],
  ['WebSQLClient', '/sqlclient', 'SQL client', 'report/connections'],
] as const;
export const date = '2026-01-10T08:00:00Z';
export const workflowInboxRow = { workflowObjectId: '9007199254740993', workflowObjectTransitionId: '9007199254740994',
    workflowTypeId: 2, objectId: '9007199254740995', objectTypeId: 1, objectTypeName: 'Fixture object', currentStateName: 'In progress',
    canExecuteActions: true, isTerminalState: false, isInitialState: false, allowsDelegation: true,
    currentStateId: 2, currentNodeNumber: 1, currentWorkflowTypeStateId: 3 };

const ownerResponses: Record<string, unknown> = {
  'servicemanagement/getservicelist': [{ serviceId: 'configuration', serviceName: 'Configuration', serviceIP: '127.0.0.1', port: 9100, startTime: date }],
  'event/queryeventsanalysis': [{ name: 'Configuration', minResponseTimeMs: 2, maxResponseTimeMs: 9, avgResponseTimeMs: 4 }],
  'event/queryeventscount': [{ name: 'Configuration', count: 20 }],
  'cacheservice/getallitems': [{ key: 'FixtureCacheKey' }],
  'cacheservice/getcacheitem': 'Fixture value',
  'queueservice/getqueuelist': [{ queueName: 'Queue:Fixture', elementCount: 1 }],
  'queueservice/getqueueitemlist': [{ key: 'fixture', itemValue: '{"content":"Queued item"}' }],
  'memorytableservice/gettablelist': [{ tableName: 'FixtureTable', elementCount: 1 }],
  'memorytableservice/gettablerowlist': [{ key: 'fixture', itemValue: 'Runtime item' }],
  'jsonobject/getjsonobjecttypessimple': [{ id: 3, typeName: 'Document', isActive: true }],
  'jsonobject/getjsonobjects': [{ id: '9007199254740993', objectName: 'Fixture JSON object', jsonObjectTypeName: 'Document', isActive: true }],
  'agent/getagentsinfo': [{ agentId: '9007199254740993', agentName: 'Fixture Agent', agentServiceIP: '127.0.0.1',
    agentPort: 9800, agentTypeKeyName: 'FullAgent', startTime: date }],
  'agent/getagentscountbytype': [{ name: 'FullAgent', count: 1 }],
  'aiframework/querycommandactivitykpisummary': { totalCommands: 1, totalInputUnits: '9007199254740993', totalOutputUnits: '2', averageDurationMs: 8 },
  'aiframework/queryproviderdashboardkpisummary': { providersCount: 1, mostActiveProviderCommandCount: 1,
    fastestProviderAvgDurationMs: 8, mostReliableProviderSuccessRate: 100 },
  'aiframework/getcommandactivityusers': { users: [], canReadAcrossTenants: false },
  'aiframework/getproviderssimple': [],
  'aiframework/getmodelssimple': [],
  'workflow/getworkflowinbox': [workflowInboxRow],
  'workflow/getobjectworkflowhistory': [{ workflowAction: 'Next', stateName: 'In progress', stateKeyName: 'InProgress',
    startDate: date, userName: 'Ada' }],
  'report/connections': ['FixtureReportReadOnly'],
  'report/executesqlcommand': [{ 'Value': 'Fixture result' }],
};

export async function mockApi(page: Page, options: {
  authenticated?: boolean; denied?: boolean; top?: boolean; limited?: boolean;
  sessionTimeZone?: string;
  excludedGrants?: string[]; saveAndClose?: boolean; accessConflict?: boolean;
  customerId?: number;
  accessModelDialog?: boolean;
  duplicateAccessGrant?: boolean;
  customerMaintenance?: boolean;
  licenceMaintenance?: boolean;
  customerLicenceMaintenance?: boolean;
  assetManagement?: boolean;
  eventManagement?: boolean;
  configurationVersions?: boolean;
  ownerPages?: boolean;
  agentCommands?: boolean;
} = {}) {
  const customerId = options.customerId ?? signedIn.customerId;
  const sessionTimeZone = options.sessionTimeZone ?? signedIn.timeZone;
  let authenticated = options.authenticated ?? true;
  let limited = options.limited ?? false;
  let saves = 0;
  let deletes = 0;
  let passwordChanges = 0;
  let directoryGrantActive = true;
  const customers = new Map([
    [1, { id: 1, customerName: 'Acme', customerTypeName: 'Business', customerTypeId: 1 }],
    [2, { id: 2, customerName: 'Example Institute', customerTypeName: 'Education', customerTypeId: 2 }],
  ]);
  const licences = new Map([[3, { id: 3, licenceName: 'Core Annual', additionalPeriodAsDays: 10, isActive: true, isDeleted: false,
    licenceApplications: [{ id: 21, licenceId: 3, applicationId: 10, isActive: true, isDeleted: false }],
  }]]);
  const applications = [{ id: 10, name: 'Core' }, { id: 11, name: 'Operations' }];
  let nextMapping = 22;
  const assets = new Map([['9007199254740993', {
    id: '9007199254740993', identifier: 'A-001', assetName: 'Laptop', assetTypeId: 1,
    assetTypeName: 'Equipment', isActive: true, isDeleted: false, features: '{"serial":"ABC"}',
  }]]);
  const events = new Map([[46, {
    id: 46, eventName: 'Session opened', keyName: 'SessionOpened', eventTypeId: 1, eventTypeName: 'Session',
    severityId: 'Information', processManagerKeyName: 'Default', isSystemEvent: true, isActive: true, isDeleted: false,
  }]]);
  const customerLicences = new Map([[81, {
    id: 81, customerId: 1, licenceId: 3, licenceTypeId: 1, licenceName: 'Core Annual', licenceTypeName: 'Annual',
    maxUserCount: 50, additionalPeriodAsDays: 10, isTrial: false, isActive: true, isDeleted: false,
    startDate: '2025-01-01T00:00:00Z', endDate: '2099-01-01T00:00:00Z',
    startDateWithOffset: '2025-01-01T08:30:32.123456+00:00', endDateWithOffset: '2099-01-01T17:45:00+00:00',
  }]]);
  const roles = new Map([[9, { id: 9, roleName: 'Operations', keyName: 'operations', isActive: true, isDeleted: false }]]);
  const workgroups = new Map([
    [10, { id: 10, workgroupName: 'Main Office', keyName: 'main-office',
      parentWorkgroupId: null, parentWorkgroupName: null, isActive: true, isDeleted: false }],
    [11, { id: 11, workgroupName: 'Operations Team', keyName: 'operations-team',
      parentWorkgroupId: 10, parentWorkgroupName: 'Main Office', isActive: true, isDeleted: false }],
  ]);
  const memberRows = membershipFixtures.map(spec => new Map([[41, {
    ...membership, [spec.parentKey]: spec.parentId, [spec.otherKey]: spec.firstOther,
    [spec.nameKey]: spec.firstName, isDeleted: false,
  }]]));
  await page.route('**/api/**', async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    async function reply(json: unknown, status = 200) { await route.fulfill({ json, status }); }
    const params = new URL(request.url()).searchParams;
    const ownerOperation = path.slice('/api/'.length);
    if (options.ownerPages && (ownerOperation in ownerResponses || ownerOperation.startsWith('aiframework/query'))) {
      expect(request.headers().authorization).toBeUndefined();
      if (request.method() === 'POST') expect(request.headers()['x-dcp-csrf']).toBe('fixture-session');
      return reply(ownerResponses[ownerOperation] ?? []);
    }
    for (const [index, spec] of membershipFixtures.entries()) {
      const prefix = '/api/' + spec.service + '/';
      if (!path.startsWith(prefix)) continue;
      const leaf = path.slice(prefix.length);
      const rows = memberRows[index];
      const memberId = Number(params.get(spec.idKey));
      if (leaf === 'get' + (spec.stem === 'userrole' ? 'userroles' : spec.stem + 's')) {
        return request.postDataJSON()[spec.parentKey] === spec.parentId ? reply([...rows.values()]) : reply({}, 403);
      }
      if (leaf === spec.choiceOperation) {
        return Number(params.get(spec.parentKey)) === spec.parentId
          ? reply([{ id: spec.secondOther, name: spec.secondName }]) : reply({}, 403);
      }
      if (leaf === 'get' + spec.stem) {
        const value = rows.get(memberId);
        return value && Number(params.get('scopeId')) === spec.parentId ? reply(value) : reply({}, 404);
      }
      if (leaf === 'save' + spec.stem || leaf === 'delete' + spec.stem) {
        if (request.headers()['x-dcp-csrf'] !== 'fixture-session' || Number(params.get('scopeId')) !== spec.parentId)
          return reply({}, 403);
        if (leaf === 'delete' + spec.stem) return rows.delete(memberId) ? reply({ success: true }) : reply({}, 404);
        const body = request.postDataJSON();
        if (body[spec.parentKey] !== spec.parentId || !body.startDateWithOffset || (body.id && !rows.has(body.id)))
          return reply({}, 409);
        const id = body.id || 71 + index;
        rows.set(id, { ...body, id, startDate: body.startDateWithOffset, endDate: body.endDateWithOffset,
          isPrimary: body.isPrimary ?? false,
          [spec.nameKey]: body[spec.otherKey] === spec.secondOther ? spec.secondName : spec.firstName });
        return reply({ success: true, data: id });
      }
    }
    switch (path) {
      case '/api/session':
        return authenticated ? reply({ ...signedIn, customerId, timeZone: sessionTimeZone, isLimitedSession: limited })
          : reply({ challenge: { csrfToken: 'fixture-prelogin', expiresAtUtc: future } }, 401);
      case '/api/session/login':
        if (request.headers()['x-dcp-csrf'] !== 'fixture-prelogin') return reply({}, 403);
        if (request.postDataJSON().otpCode !== '123456') return reply({ errorCode: 'OTP_REQUIRED', receiveTimeAsSeconds: 120 }, 428);
        authenticated = true;
        return reply({ ...signedIn, customerId, timeZone: sessionTimeZone, isLimitedSession: limited });
      case '/api/userservice/changepassword':
        if (request.headers()['x-dcp-csrf'] !== 'fixture-session') return reply({}, 403);
        passwordChanges++;
        limited = false;
        return reply({ success: true });
      case '/api/userservice/getuserpreferencesweb':
        return reply({ ...preferences, menuPosition: options.top ? 'Top' : 'Left',
          saveAndCloseBehaviour: options.saveAndClose ?? preferences.saveAndCloseBehaviour });
      case '/api/userservice/getuserprofile':
        return reply({ ...userDetail, id: signedIn.userId, userName: signedIn.userName, email: 'ada@example.test' });
      case '/api/userservice/getusersessions':
        return reply({ data: [{ startDate: '2025-01-01T12:00:00Z', isSuccess: true }], totalRecords: 1 });
      case '/api/userservice/getuseraccessibleelements':
        return reply(options.denied ? elements.slice(0, 2)
          : [...elements, ...(options.accessModelDialog ? [
            node(75, 11, 'WebAccessModelEdit', 'WebForm'),
            node(76, 25, 'WebViewAccessModel', 'WebFormAction'),
            node(77, 25, 'WebEditAccessModel', 'WebFormAction'),
            node(78, 75, 'WebSaveAccessModel', 'WebFormAction'),
          ] : []), ...(options.customerMaintenance ? [
            node(79, 70, 'WebCustomerEdit', 'WebForm'),
            node(80, 71, 'WebViewCustomer', 'WebFormAction'),
            node(81, 71, 'WebEditCustomer', 'WebFormAction'),
            node(82, 71, 'WebDeleteCustomer', 'WebFormAction'),
            node(83, 79, 'WebSaveCustomer', 'WebFormAction'),
            node(150, 71, 'WebAddCustomer', 'WebFormAction'),
          ] : []), ...(options.licenceMaintenance ? [
            node(88, 73, 'WebAddLicence', 'WebFormAction'),
            node(89, 73, 'WebEditLicence', 'WebFormAction'),
            node(90, 73, 'WebDeleteLicence', 'WebFormAction'),
            node(91, 84, 'WebSaveLicence', 'WebFormAction'),
          ] : []), ...(options.customerLicenceMaintenance ? [
            node(92, 72, 'WebAddCustomerLicence', 'WebFormAction'),
            node(93, 72, 'WebEditCustomerLicence', 'WebFormAction'),
            node(94, 72, 'WebDeleteCustomerLicence', 'WebFormAction'),
            node(95, 86, 'WebSaveCustomerLicence', 'WebFormAction'),
          ] : []), ...(options.assetManagement ? [
            node(96, 10, 'AssetWebUI', 'WebUIModule', false, 'Assets'),
            node(97, 96, 'WebAssetList', 'WebForm', true),
            node(98, 96, 'WebAssetDashboard', 'WebForm', true),
            node(99, 96, 'WebAssetEdit', 'WebForm'),
            node(100, 97, 'WebAddAsset', 'WebFormAction'),
            node(101, 97, 'WebEditAsset', 'WebFormAction'),
            node(102, 97, 'WebDeleteAsset', 'WebFormAction'),
            node(103, 97, 'WebViewAsset', 'WebFormAction'),
            node(104, 99, 'WebSaveAsset', 'WebFormAction'),
          ] : []), ...(options.eventManagement ? [
            node(105, 10, 'EventWebUI', 'WebUIModule', false, 'Events'),
            node(106, 105, 'WebEventList', 'WebForm', true),
            node(107, 105, 'WebEventDashboard', 'WebForm', true),
            node(108, 105, 'WebEventEdit', 'WebForm'),
            node(109, 106, 'WebAddEvent', 'WebFormAction'),
            node(110, 106, 'WebEditEvent', 'WebFormAction'),
            node(111, 106, 'WebDeleteEvent', 'WebFormAction'),
            node(112, 106, 'WebViewEvent', 'WebFormAction'),
            node(113, 108, 'WebSaveEvent', 'WebFormAction'),
            node(145, 105, 'WebEventObjectList', 'WebForm', true),
          ] : []), ...(options.configurationVersions ? [
            node(146, 70, 'WebConfigurationElementList', 'WebForm', true),
            node(147, 146, 'WebListVersionsConfigurationElement', 'WebFormAction'),
            node(148, 70, 'WebConfigurationElementVersionList', 'WebForm'),
            node(149, 148, 'WebDeleteConfigurationElementVersion', 'WebFormAction'),
            node(151, 70, 'WebConfigurationElementVersionEdit', 'WebForm'),
            node(152, 148, 'WebAddConfigurationElementVersion', 'WebFormAction'),
            node(153, 148, 'WebViewConfigurationElementVersion', 'WebFormAction'),
            node(154, 148, 'WebEditConfigurationElementVersion', 'WebFormAction'),
            node(155, 151, 'WebSaveConfigurationElementVersion', 'WebFormAction'),
          ] : []), ...(options.ownerPages ? [
            node(120, 10, 'OwnerModule', 'WebUIModule'),
            ...ownerRoutes.map(([key], index) => node(121 + index, 120, key, 'WebForm', true)),
            node(133, 120, 'WebCacheItemDetail', 'WebForm'),
            node(134, 122, 'WebViewCacheItem', 'WebFormAction'),
            node(135, 120, 'WebQueueItemList', 'WebForm'),
            node(136, 123, 'WebListQueueItems', 'WebFormAction'),
            node(137, 120, 'WebTableRowList', 'WebForm'),
            node(138, 124, 'WebListTableRows', 'WebFormAction'),
            node(139, 130, 'WebWorkflowInboxHistory', 'WebFormAction'),
            node(140, 130, 'WebOpenWorkflowObject', 'WebFormAction'),
            node(141, 130, 'WebWorkflowInboxNext', 'WebFormAction'),
            node(142, 130, 'WebWorkflowInboxRestart', 'WebFormAction'),
            node(143, 130, 'WebWorkflowInboxCancel', 'WebFormAction'),
            node(144, 130, 'WebWorkflowInboxCompleted', 'WebFormAction'),
          ] : []), ...(options.agentCommands ? [
            node(160, 10, 'AgentWebUI', 'WebUIModule', false, 'Agents'),
            node(161, 160, 'WebAgentCommand', 'WebForm', true),
            node(162, 160, 'WebAgentExecutionList', 'WebForm', true),
            node(163, 160, 'WebAgentExecutionDetail', 'WebForm'),
            node(164, 161, 'WebSubmitAgentCommand', 'WebFormAction'),
            node(165, 163, 'WebStopAgentCommand', 'WebFormAction'),
            node(166, 163, 'WebApproveAndMergeCodingAssignment', 'WebFormAction'),
            node(167, 163, 'WebRejectCodingAssignment', 'WebFormAction'),
            node(168, 163, 'WebPushCodingVersionBranch', 'WebFormAction'),
            node(169, 160, 'WebCodingRepositoryList', 'WebForm', true),
            node(177, 160, 'WebCodingRepositoryEdit', 'WebForm'),
            node(178, 169, 'WebAddCodingRepository', 'WebFormAction'),
            node(179, 169, 'WebEditCodingRepository', 'WebFormAction'),
            node(180, 177, 'WebSaveCodingRepository', 'WebFormAction'),
          ] : [])].filter(element => !options.excludedGrants?.includes(element.keyName)));
      case '/api/customerservice/getcustomerlicencessimple':
        return reply([{ customerId, licenceId: 3 }]);
      case '/api/assetservice/getassettypessimple':
        return reply([{ id: 1, name: 'Equipment', isActive: true }, { id: 2, name: 'Legacy', isActive: false }]);
      case '/api/assetservice/getassets': {
        const { assetType } = request.postDataJSON();
        return reply([...assets.values()].filter(item => assetType === -1 || item.assetTypeId === assetType));
      }
      case '/api/assetservice/getasset': {
        const asset = assets.get(params.get('assetId') ?? '');
        return asset ? reply(asset) : reply({}, 404);
      }
      case '/api/assetservice/saveasset': {
        const body = request.postDataJSON();
        if (request.headers()['x-dcp-csrf'] !== 'fixture-session' ||
          (body.id !== '0' && !assets.has(body.id))) return reply({}, 403);
        const id = body.id === '0' ? '9007199254740995' : body.id;
        assets.set(id, { ...body, id, assetTypeName: 'Equipment' });
        return reply({ success: true, data: id });
      }
      case '/api/assetservice/deleteasset':
        return request.headers()['x-dcp-csrf'] === 'fixture-session' && assets.delete(params.get('assetId') ?? '')
          ? reply({ success: true }) : reply({}, 403);
      case '/api/assetservice/getassettypescount':
        return reply([{ name: 'Equipment', count: 7 }, { name: 'Other', count: 3 }]);
      case '/api/event/getwebeventdashboard':
        return reply({ rootGroups: [{ name: 'Platform', count: 12 }], groups: [{ name: 'Security', count: 12 }],
          eventTypes: [{ name: 'Login', count: 12 }] });
      case '/api/event/getevents':
        return reply([...events.values()]);
      case '/api/event/getevent': {
        const event = events.get(Number(params.get('eventId')));
        return event ? reply(event) : reply({}, 404);
      }
      case '/api/event/geteventtypessimple':
        return reply([{ id: 1, name: 'Session' }]);
      case '/api/event/saveevent': {
        const body = request.postDataJSON();
        if (customerId !== 0 || request.headers()['x-dcp-csrf'] !== 'fixture-session' ||
          (body.id && !events.has(body.id))) return reply({}, 403);
        const id = body.id || 47;
        events.set(id, { ...body, id, eventTypeName: 'Session' });
        return reply({ success: true, data: id });
      }
      case '/api/event/deleteevent':
        return customerId === 0 && request.headers()['x-dcp-csrf'] === 'fixture-session' &&
          events.delete(Number(params.get('eventId'))) ? reply({ success: true }) : reply({}, 403);
      case '/api/customerservice/getcustomers': {
        const rows = [...customers.values()];
        const { customerType } = request.postDataJSON();
        return reply(customerId === 0
          ? rows.filter(row => customerType === -1 || row.customerTypeId === customerType)
          : rows.filter(row => row.id === customerId));
      }
      case '/api/customerservice/getcustomer': {
        const id = Number(params.get('customerId'));
        if (customerId !== 0 && customerId !== id) return reply({}, 403);
        const row = customers.get(id);
        return row ? reply({ ...row, keyName: 'example-customer', countryId: 1, countryRegionId: 0, cityId: 2,
          infoEmail: 'info@example.test', supportEmail: 'support@example.test', phone: '5550123456',
          language: 'en-US', timeZone: 'UTC', isActive: true, isDeleted: false }) : reply({}, 404);
      }
      case '/api/customerservice/savecustomer': {
        const body = request.postDataJSON();
        const row = customers.get(body.id);
        if (request.headers()['x-dcp-csrf'] !== 'fixture-session' || !row || (customerId !== 0 && customerId !== body.id))
          return reply({}, 403);
        customers.set(row.id, { ...row, ...body });
        return reply({ success: true, data: row.id });
      }
      case '/api/customerservice/deletecustomer': {
        const id = Number(params.get('customerId'));
        return (customerId === 0 || customerId === id) && request.headers()['x-dcp-csrf'] === 'fixture-session' &&
          customers.delete(id) ? reply({ success: true }) : reply({}, 403);
      }
      case '/api/customerservice/getcustomertypessimple':
        return reply([{ id: 1, name: 'Business' }, { id: 2, name: 'Education' }]);
      case '/api/customerservice/getlicences':
        return reply([...licences.values()]);
      case '/api/customerservice/getlicence': {
        const licence = licences.get(Number(params.get('licenceId')));
        return licence ? reply(licence) : reply({}, 404);
      }
      case '/api/customerservice/getweblicenceapplications':
        return customerId === 0 ? reply(applications) : reply({}, 403);
      case '/api/customerservice/savelicence': {
        const { licenceApplications, ...body } = request.postDataJSON();
        if (customerId !== 0 || request.headers()['x-dcp-csrf'] !== 'fixture-session' ||
          (body.id ? !licences.has(body.id) : licenceApplications.length > 0)) return reply({}, 403);
        const id = body.id || 4;
        const rows = new Map(licences.get(id)?.licenceApplications.map(row => [row.id, row]));
        for (const row of licenceApplications) {
          if (row.licenceId !== id || (row.id && !rows.has(row.id))) return reply({}, 400);
          const mappingId = row.id || nextMapping++;
          rows.set(mappingId, { ...row, id: mappingId });
        }
        licences.set(id, { ...body, id, licenceApplications: [...rows.values()] });
        return reply({ success: true, data: id });
      }
      case '/api/customerservice/deletelicence':
        return customerId === 0 && request.headers()['x-dcp-csrf'] === 'fixture-session' &&
          licences.delete(Number(params.get('licenceId'))) ? reply({ success: true }) : reply({}, 403);
      case '/api/customerservice/getcustomerlicences':
        return customerId === 0 && request.postDataJSON().customerId === 1
          ? reply([...customerLicences.values()])
          : reply({}, 403);
      case '/api/customerservice/getcustomerlicence': {
        const record = customerLicences.get(Number(params.get('customerLicenceId')));
        return customerId === 0 && params.get('customerId') === '1' && record ? reply(record) : reply({}, 404);
      }
      case '/api/customerservice/getwebcustomerlicencechoices':
        return customerId === 0 && params.get('customerId') === '1'
          ? reply({ licences: [{ id: 3, name: 'Core Annual' }], licenceTypes: [{ id: 1, name: 'Annual' }] })
          : reply({}, 403);
      case '/api/customerservice/savecustomerlicence': {
        const body = request.postDataJSON();
        if (customerId !== 0 || params.get('customerId') !== '1' || body.customerId !== 1 ||
          request.headers()['x-dcp-csrf'] !== 'fixture-session' || (body.id && !customerLicences.has(body.id))) return reply({}, 403);
        const id = body.id || 82;
        customerLicences.set(id, { ...body, id, licenceName: 'Core Annual', licenceTypeName: 'Annual',
          startDate: body.startDateWithOffset, endDate: body.endDateWithOffset });
        return reply({ success: true, data: id });
      }
      case '/api/customerservice/deletecustomerlicence':
        return customerId === 0 && params.get('customerId') === '1' && request.headers()['x-dcp-csrf'] === 'fixture-session' &&
          customerLicences.delete(Number(params.get('customerLicenceId'))) ? reply({ success: true }) : reply({}, 403);
      case '/api/customerservice/getlicenceapplicationsssimple':
        return reply([...licences.values()].flatMap(licence => licence.licenceApplications.filter(row => row.isActive)
          .map(row => ({ licenceId: licence.id, applicationId: row.applicationId,
            applicationName: applications.find(app => app.id === row.applicationId)?.name }))));
      case '/api/customerservice/getcustomerlicenceinfo':
        return reply({ licenceName: 'Core', licenceTypeName: 'Core', startDate: '2025-01-01', endDate: '2099-01-01', isTrial: false, maxUserCount: 50 });
      case '/api/customerservice/getownercustomer':
        return reply({ name: 'DCP', infoMail: 'info@example.test', supportMail: 'support@example.test' });
      case '/api/userservice/getuserspaged':
        return reply({ data: deletes ? [] : [userRow], totalRecords: deletes ? 0 : 1 });
      case '/api/userservice/getuser':
        return reply(userDetail);
      case '/api/roleservice/getroles':
        return reply([...roles.values()]);
      case '/api/roleservice/getrole': {
        const role = roles.get(Number(new URL(request.url()).searchParams.get('roleId')));
        return role ? reply(role) : reply({}, 404);
      }
      case '/api/roleservice/saverole': {
        if (request.headers()['x-dcp-csrf'] !== 'fixture-session') return reply({}, 403);
        const role = request.postDataJSON();
        if (role.id && !roles.has(role.id)) return reply({}, 404);
        const id = role.id || 91;
        roles.set(id, { ...role, id });
        return reply({ success: true, data: id });
      }
      case '/api/roleservice/deleterole': {
        if (request.headers()['x-dcp-csrf'] !== 'fixture-session') return reply({}, 403);
        const id = Number(new URL(request.url()).searchParams.get('roleId'));
        return roles.delete(id) ? reply({ success: true }) : reply({}, 404);
      }
      case '/api/workgroupservice/getworkgroups':
        return reply([...workgroups.values()]);
      case '/api/workgroupservice/getworkgroup': {
        const group = workgroups.get(Number(new URL(request.url()).searchParams.get('workgroupId')));
        return group ? reply(group) : reply({}, 404);
      }
      case '/api/workgroupservice/hasrootworkgroup':
        return reply([...workgroups.values()].some(group => group.parentWorkgroupId == null));
      case '/api/workgroupservice/saveworkgroup': {
        if (request.headers()['x-dcp-csrf'] !== 'fixture-session') return reply({}, 403);
        const group = request.postDataJSON();
        if (group.id && !workgroups.has(group.id)) return reply({}, 404);
        const id = group.id || 92;
        workgroups.set(id, { ...group, id, parentWorkgroupName: workgroups.get(group.parentWorkgroupId)?.workgroupName ?? null });
        return reply({ success: true, data: id });
      }
      case '/api/workgroupservice/deleteworkgroup': {
        if (request.headers()['x-dcp-csrf'] !== 'fixture-session') return reply({}, 403);
        const id = Number(new URL(request.url()).searchParams.get('workgroupId'));
        return workgroups.delete(id) ? reply({ success: true }) : reply({}, 404);
      }
      case '/api/accessservice/getaccessmodels': {
        const { userId, roleId, workgroupId } = request.postDataJSON();
        if (userId !== 8 && roleId !== 9 && workgroupId !== 10) return reply({}, 403);
        const state = { checked: true, isActive: true, isDeleted: false, accessRight: 'Execute' };
        return reply([
          { ...state, id: 1, accessModelId: 101, parentConfigurationElementId: 0, elementName: 'Security', configurationElementTypeName: 'Module' },
          { ...state, id: 2, accessModelId: 102, parentConfigurationElementId: 1, elementName: 'Directory', configurationElementTypeName: 'Page',
            checked: directoryGrantActive, isActive: directoryGrantActive },
          ...(options.duplicateAccessGrant ? [{ ...state, id: 3, accessModelId: 0, hasMultipleGrants: true,
            parentConfigurationElementId: 2, elementName: 'Duplicate action', configurationElementTypeName: 'Action' }] : []),
        ]);
      }
      case '/api/accessservice/savewebaccessmodels': {
        const { scope, changes } = request.postDataJSON();
        if (request.headers()['x-dcp-csrf'] !== 'fixture-session' || scope.userId !== 8 ||
          changes.length !== 1 || changes[0].grantId !== 102 || changes[0].elementId !== 2) return reply({}, 403);
        if (options.accessConflict) return reply({}, 409);
        directoryGrantActive = changes[0].isActive;
        return reply({ success: true });
      }
      case '/api/accessservice/getaccessmodel':
        return params.get('userId') === '8' && params.get('elementId') === '2' && params.get('accessModelId') === '102'
          ? reply({ id: 102, isActive: directoryGrantActive, isDeleted: false, insertedBy: 7, insertedDate: future })
          : reply({}, 404);
      case '/api/document/getobjectdocuments':
        return reply([{ documentId: 42, documentName, isDeleted: false }]);
      case '/api/document/downloadobjectdocument':
        return route.fulfill({ contentType: 'image/png', body: Buffer.from(fixturePng, 'base64') });
      case '/api/globalentityservice/getcountriessimple':
        return reply([{ id: 1, countryName: 'Türkiye' }]);
      case '/api/globalentityservice/getcountryregionssimple':
        return reply([]);
      case '/api/globalentityservice/getcitiessimple':
        return reply([{ id: 2, countryId: 1, countryRegionId: 0, cityName: 'Istanbul' }]);
      case '/api/userservice/saveuser':
        saves++;
        if (request.headers()['x-dcp-csrf'] !== 'fixture-session') return reply({}, 403);
        return reply({ success: true, data: 8 });
      case '/api/userservice/deleteuser':
        deletes++;
        return reply({ success: true });
      default:
        return reply({}, 404);
    }
  });
  return { saves: () => saves, deletes: () => deletes, passwordChanges: () => passwordChanges };
}

export async function expectWithinViewport(locator: Locator, viewport: { width: number; height: number }, vertical = false) {
  await expect(locator).toBeVisible();
  const bounds = (await locator.boundingBox())!;
  expect(bounds.x).toBeGreaterThanOrEqual(-1);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width + 1);
  if (vertical) {
    expect(bounds.y).toBeGreaterThanOrEqual(-1);
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(viewport.height + 1);
  }
}

export async function expectNoPageOverflow(page: Page, width: number) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
}

export const responsiveSizes = [
  { name: 'mobile', width: 320, height: 640 },
  { name: 'landscape mobile', width: 568, height: 320 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1440, height: 900 },
];
