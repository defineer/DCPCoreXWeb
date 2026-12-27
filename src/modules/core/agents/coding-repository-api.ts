import { useCallback } from 'react';
import { z } from 'zod';
import { useSession } from '@/app/session';
import { withQuery, type HttpClientManager } from '@/shared/http';
import { useResource } from '@/shared/resource';
import { deploymentSchema } from './deployment-settings';

const endpoint = '/api/agent/';
const repositorySchema = z.object({
  id: z.number().int().positive(),
  productKeyName: z.string(),
  displayName: z.string(),
  isActive: z.boolean(),
  isProvisioned: z.boolean(),
  testRoots: z.array(z.string()).optional(),
  deployment: deploymentSchema.nullish(),
  deploymentVersion: z.string().nullish(),
});
export type CodingRepository = z.infer<typeof repositorySchema>;
export type CodingRepositoryDraft = Pick<CodingRepository, 'productKeyName' | 'displayName' | 'isActive' | 'testRoots' | 'deployment' | 'deploymentVersion'>;

export const repositoryPages = { list: 'WebCodingRepositoryList', editor: 'WebCodingRepositoryEdit' };
export const repositoryActions = { new: 'WebAddCodingRepository', edit: 'WebEditCodingRepository', save: 'WebSaveCodingRepository' };

export function useCodingRepositories(loadChoices: boolean, enabled = true) {
  const { http } = useSession();
  const load = useCallback((signal: AbortSignal) => enabled
    ? http.json(endpoint + (loadChoices ? 'getcodingrepositorychoices' : 'listcodingrepositories'), z.array(repositorySchema), { signal })
    : Promise.resolve([]), [http, loadChoices, enabled]);
  return useResource(load);
}

export function saveCodingRepository(http: HttpClientManager, draft: CodingRepositoryDraft, id?: number) {
  const path = id ? withQuery(endpoint + 'updatecodingrepository', { id }) : endpoint + 'createcodingrepository';
  return http.json(path, z.unknown(), { method: 'POST', body: draft });
}

