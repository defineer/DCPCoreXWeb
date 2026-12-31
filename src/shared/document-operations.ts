import { z } from 'zod';
import { confirmCommand, withQuery, type HttpClientManager } from './http';

const documentId = z.string().regex(/^[1-9][0-9]*$/);
export const documentVersionPin = z.object({
  documentObjectId: documentId,
  versionId: documentId,
  contentDigest: z.string().regex(/^[a-f0-9]{64}$/i),
});
export type DocumentVersionPin = z.infer<typeof documentVersionPin>;

const versionInfo = z.object({ versionId: documentId, versionName: z.string().nullish() });

export const objectDocument = z.object({
  documentId: z.string().regex(/^[1-9][0-9]*$/),
  documentName: z.string(),
  documentFileTypeName: z.string().nullish(),
  documentTypeName: z.string().nullish(),
  description: z.string().nullish(),
  isDeleted: z.boolean(),
  isActive: z.boolean().optional(),
  latestVersionId: documentId.nullish(),
  versions: z.array(versionInfo).nullish(),
});
export type ObjectDocument = z.infer<typeof objectDocument>;

export interface DocumentOperations {
  maxUploadBytes: number;
  extensions: readonly string[];
  list(signal: AbortSignal): Promise<ObjectDocument[]>;
  download(id: string, signal: AbortSignal, versionId?: string): Promise<{ blob: Blob; name?: string; mime: string }>;
  upload(file: File, signal: AbortSignal, documentObjectId?: string): Promise<void>;
  remove?(id: string, signal: AbortSignal): Promise<void>;
  setActive?(id: string, active: boolean, signal: AbortSignal): Promise<void>;
}

export function objectDocumentOperations(http: HttpClientManager, objectType: string, objectId: string): DocumentOperations {
  const base = '/api/document/';
  const scope = { objectType, objectId };
  return {
    maxUploadBytes: 10 * 1024 * 1024,
    extensions: ['.pdf', '.png', '.jpg', '.jpeg', '.gif', '.txt', '.docx', '.xlsx'],
    list: signal => http.json(withQuery(base + 'getobjectdocuments', scope), z.array(objectDocument), {
      signal, exactIntegerFields: ['documentId', 'latestVersionId', 'versionId'],
    }),
    download: (documentObjectId, signal, versionId) => http.file(
      withQuery(base + 'downloadobjectdocument', { ...scope, documentObjectId, ...(versionId ? { versionId } : {}) }), { signal }),
    async upload(file, signal, documentObjectId) {
      const body = new FormData();
      body.append('files', file);
      const result = await http.json(
        withQuery(base + 'uploadobjectdocuments', { ...scope, ...(documentObjectId ? { documentObjectId } : {}) }),
        z.object({ success: z.boolean(), message: z.string().nullish(), data: documentVersionPin.optional() }),
        { method: 'POST', body, signal, exactIntegerFields: ['documentObjectId', 'versionId'] },
      );
      documentVersionPin.parse(confirmCommand(result).data);
    },
  };
}
