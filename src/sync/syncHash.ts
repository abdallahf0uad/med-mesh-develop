/**
 * Stable sync hash for a document.
 *
 * Medical records are immutable, so their stored `contentHash` is used (it
 * does not change when `syncStatus` is flipped to `synced`). Patients are
 * updated in place by the repository, so their current fields are hashed
 * instead of the stale original `contentHash`.
 */

import { generateContentHash } from '../utils/contentHash';
import type { BaseDocument } from '../database/types/pouchdb';

export async function computeDocumentSyncHash(doc: BaseDocument): Promise<string> {
  if (doc.type === 'medical_record' && doc.contentHash) {
    return doc.contentHash;
  }

  const {
    _rev: _ignoredRev,
    contentHash: _ignoredContentHash,
    syncStatus: _ignoredSyncStatus,
    updatedAt: _ignoredUpdatedAt,
    parentHash: _ignoredParentHash,
    ...hashable
  } = doc as any;

  return generateContentHash(hashable);
}
