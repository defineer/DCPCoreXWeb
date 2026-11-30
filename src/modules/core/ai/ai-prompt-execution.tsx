import { useCallback, useRef, useState } from 'react';
import { useSession } from '@/app/session';
import { useWorkspace } from '@/app/workspace';
import { useGlobalization } from '@/shared/globalization';
import { ApiFailure } from '@/shared/http';
import { useResource } from '@/shared/resource';
import { DefinitionList, Page, PageGroup, StatusPanel } from '@/shared/ui/page';
import { Button, SelectField, TextAreaField } from '@/shared/ui/primitives';
import { toast } from '@/shared/ui/toasts';
import { ActivityDetails } from './ai-activity-list';
import { executePrompt, getPromptExecutionOptions, type PromptExecutionResult } from './ai-api';

const page = 'WebAIPromptExecution';
const action = 'WebExecuteAIPrompt';

export function AiPromptExecution() {
  const { http, state } = useSession();
  const { canAction } = useWorkspace();
  const { t, number } = useGlobalization();
  const [providerId, setProviderId] = useState('');
  const [modelId, setModelId] = useState('');
  const [prompt, setPrompt] = useState('');
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<PromptExecutionResult>();
  const [failure, setFailure] = useState<unknown>();
  const [openActivity, setOpenActivity] = useState(false);
  const running = useRef(false);
  const isCommonCustomer = state.stage === 'authenticated' && state.session.customerId === 0;
  const load = useCallback((signal: AbortSignal) => isCommonCustomer
    ? getPromptExecutionOptions(http, signal)
    : Promise.resolve(undefined), [http, isCommonCustomer]);
  const options = useResource(load);
  const data = options.state === 'ready' ? options.data : undefined;
  const providers = new Map<string, string>(data?.models.map(model => [String(model.providerId), model.providerName]));
  const models = data?.models.filter(model => String(model.providerId) === providerId) ?? [];
  const selected = models.find(model => String(model.planModelId) === modelId);
  const canExecute = isCommonCustomer && canAction(page, action) && !pending &&
    Boolean(data && selected && prompt.trim() && prompt.length <= data.maxPromptLength);
  const canViewActivity = canAction('WebAICommandActivityList', 'WebViewCommandActivity');
  const money = new Intl.NumberFormat(number.resolvedOptions().locale, { maximumFractionDigits: 8 });
  const amount = (value?: number | null, currency?: string | null) =>
    value == null ? t('AI.Prompt.Unavailable') : [money.format(value), currency].filter(Boolean).join(' ');
  const tokens = (value?: string | null) =>
    value == null ? t('AI.Prompt.Unavailable') : number.format(BigInt(value));

  async function execute() {
    if (running.current || !canExecute || !selected) return;
    running.current = true;
    setPending(true);
    setResult(undefined);
    setFailure(undefined);
    try {
      setResult(await executePrompt(http, selected.planModelId, prompt));
    } catch (requestFailure) {
      setFailure(requestFailure);
      if (requestFailure instanceof ApiFailure && requestFailure.status === 404) options.refresh();
    } finally {
      running.current = false;
      setPending(false);
    }
  }

  async function copyResponse(response: string) {
    try {
      await navigator.clipboard.writeText(response);
      toast.success(t('AI.Prompt.Copied'));
    } catch {
      toast.error(t('AI.Prompt.CopyFailed'));
    }
  }

  const totalTokens = result?.inputTokens != null && result.outputTokens != null
    ? String(BigInt(result.inputTokens) + BigInt(result.outputTokens)) : undefined;

  return <Page id="AIPromptExecution" title={t('AI.Prompt.Title')}>
    {!isCommonCustomer || (options.state === 'error' && options.error instanceof ApiFailure && options.error.status === 403)
      ? <StatusPanel kind="denied" />
      : options.state === 'loading' ? <StatusPanel kind="loading" />
      : options.state === 'error' ? <StatusPanel kind="error" error={options.error} retry={options.refresh} />
      : data && <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,4fr)_minmax(0,5fr)]">
        <PageGroup title={t('AI.Prompt.Command')}>
          <form className="grid min-w-0 gap-4" onSubmit={event => { event.preventDefault(); void execute(); }}>
            <div className="rounded-md bg-muted px-3 py-2 text-sm">
              <strong>{t('AI.Prompt.Plan')} {data.planName}</strong>
              <span className="ms-2 text-muted-foreground">· {t('AI.Prompt.TextChat')}</span>
            </div>
            {providers.size === 0 ? <p role="status">{t('AI.Prompt.NoModels')}</p> : <>
              <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                <SelectField label={t('Provider', undefined, 'Core')} value={providers.has(providerId) ? providerId : ''}
                  options={[{ value: '', label: t('AI.Prompt.SelectProvider') },
                    ...Array.from(providers, ([value, label]) => ({ value, label }))]}
                  disabled={pending} onChange={value => { setProviderId(value); setModelId(''); }} />
                <SelectField label={t('Model', undefined, 'Core')} value={selected ? modelId : ''}
                  options={[{ value: '', label: t('AI.Prompt.SelectModel') },
                    ...models.map(model => ({ value: String(model.planModelId), label: model.modelName }))]}
                  disabled={pending || !models.length} onChange={setModelId} />
              </div>
              <TextAreaField label={t('AI.Prompt.Prompt')} value={prompt} onChange={setPrompt}
                readOnly={pending} maxLength={data.maxPromptLength} rows={8} />
              <p className="text-right text-sm tabular-nums text-muted-foreground">
                {number.format(prompt.length)} / {number.format(data.maxPromptLength)}
              </p>
              <div className="flex flex-wrap gap-3">
                <Button type="submit" variant="primary" disabled={!canExecute}>{t('AI.Prompt.Execute')}</Button>
                <Button disabled={pending || !prompt} onClick={() => {
                  setPrompt('');
                  setResult(undefined);
                  setFailure(undefined);
                }}>{t('Clear', undefined, 'Core')}</Button>
              </div>
            </>}
          </form>
        </PageGroup>
        <PageGroup title={t('AI.Prompt.Result')}>
          {pending ? <p role="status">{t('AI.Prompt.Pending')}</p>
            : failure ? <div className="grid gap-2">
              <StatusPanel kind="error" error={failure} />
              {(!(failure instanceof ApiFailure) || failure.status === 0 || failure.status >= 500) &&
                <p className="text-sm">{t('AI.Prompt.UnknownOutcome')}</p>}
            </div>
            : result ? <div className="grid min-w-0 gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <strong role="status">{t('AI.Prompt.Outcome.' + result.outcome)}</strong>
                {result.response && <Button onClick={() => void copyResponse(result.response ?? '')}>{t('AI.Prompt.Copy')}</Button>}
              </div>
              {result.totalDurationRecorded === false &&
                <p role="alert" className="text-sm">{t('AI.Prompt.TimingSaveUnconfirmed')}</p>}
              {result.response && <div>
                <h3 className="mb-1 text-sm font-semibold">{t('AI.Prompt.Response')}</h3>
                <div className="max-h-96 overflow-auto whitespace-pre-wrap break-words rounded-md border border-border bg-muted p-3 text-sm">
                  {result.response}
                </div>
              </div>}
              <DefinitionList compact items={[
                [t('AI.Prompt.TotalTime'), number.format(BigInt(result.totalDurationMs)) + ' ms'],
                [t('AI.Prompt.ModelTime'), number.format(result.modelDurationMs) + ' ms'],
                [t('AI.Prompt.InputTokens'), tokens(result.inputTokens)],
                [t('AI.Prompt.OutputTokens'), tokens(result.outputTokens)],
                [t('AI.Prompt.TotalTokens'), tokens(totalTokens)],
                [t('AI.Cost'), amount(result.providerCost, result.providerCurrency)],
                [t('AI.Prompt.CustomerCharge'), amount(result.customerCharge, result.customerCurrency)],
                [t('Provider', undefined, 'Core'), result.provider],
                [t('Model', undefined, 'Core'), result.model],
                [t('AI.Prompt.ActivityId'), result.activityId],
                [t('AI.Prompt.TraceId'), result.traceId],
                ...(result.providerResponseId ? [[t('AI.Prompt.ProviderResponseId'), result.providerResponseId] as [string, string]] : []),
              ]} />
              {result.activityId && canViewActivity &&
                <Button className="justify-self-start" onClick={() => setOpenActivity(true)}>{t('AI.Prompt.OpenActivity')}</Button>}
            </div> : <p className="text-sm text-muted-foreground">{t('AI.Prompt.NoResult')}</p>}
        </PageGroup>
      </div>}
    {openActivity && result?.activityId && canViewActivity &&
      <ActivityDetails id={result.activityId} onClose={() => setOpenActivity(false)} />}
  </Page>;
}

