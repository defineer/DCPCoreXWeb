import { useEffect, useState } from 'react';
import { ApiFailure } from '@/shared/http';
import { useResource } from '@/shared/resource';

function isTemporaryFailure(error: unknown) {
  return error instanceof ApiFailure && (error.kind === 'transport' || error.kind === 'timeout' ||
    (error.kind === 'http' && [408, 429, 500, 502, 503, 504].includes(error.status)));
}

export function useAgentDetailResource<T>(load: (signal: AbortSignal) => Promise<T>, scope: object = load) {
  const result = useResource(load);
  const [last, setLast] = useState<{ scope: object; data: T }>();
  const ready = result.state === 'ready' ? result.data : undefined;
  const clear = result.state === 'error' && !isTemporaryFailure(result.error);

  // Keep the last successful read through a temporary failure and its retries only within the same scope.
  useEffect(() => {
    if (ready !== undefined) setLast({ scope, data: ready });
    else if (clear || result.state === 'ready') setLast(undefined);
    else setLast(previous => previous?.scope === scope ? previous : undefined);
  }, [result.state, ready, clear, scope]);

  const retained = !clear && last?.scope === scope ? last.data : undefined;
  const detail = result.state === 'ready' ? result.data : retained;
  const recovering = result.state === 'error' || (result.state === 'loading' && !result.previousData && !!retained);
  return { ...result, detail, recovering };
}
