import { describe, it, expect, beforeEach } from 'vitest';
import {
  enqueueOfflineAction,
  getOfflineQueue,
  removeOfflineQueueItem,
  clearUserCache,
} from '../services/offlineQueue';

describe('Offline Queue', () => {
  beforeEach(() => {
    clearUserCache();
  });

  it('enqueues, deduplicates by client_id, and removes items', () => {
    enqueueOfflineAction({
      client_id: 'cid-1',
      action: 'create',
      payload: { amount: 500, description: 'Coffee' },
      created_at: '2026-12-05T10:00:00Z',
    });
    // Duplicate client_id should not create a second entry
    enqueueOfflineAction({
      client_id: 'cid-1',
      action: 'create',
      payload: { amount: 500, description: 'Coffee' },
      created_at: '2026-12-05T10:00:00Z',
    });

    expect(getOfflineQueue()).toHaveLength(1);

    removeOfflineQueueItem('cid-1');
    expect(getOfflineQueue()).toHaveLength(0);
  });
});
