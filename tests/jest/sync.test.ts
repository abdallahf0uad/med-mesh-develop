import { act, renderHook } from '@testing-library/react-native';

jest.mock('../../src/database/services/SyncService.web', () => {
  const instance = {
    initialize: jest.fn(async () => {}),
    syncWithPeer: jest.fn(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }),
    getCurrentSession: jest.fn(() => null),
    getSyncStatus: jest.fn(() => ({ isActive: false })),
    getPendingOperations: jest.fn(async () => []),
    cancelSync: jest.fn(),
  };
  return { SyncService: { getInstance: () => instance } };
});

import { SyncService } from '../../src/database/services/SyncService.web';
import { cancelSync, useSync } from '../../src/hooks/useSync';

const service = (SyncService.getInstance as any)() as {
  syncWithPeer: jest.Mock;
  cancelSync: jest.Mock;
};

describe('sync handle', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    cancelSync();
    jest.clearAllMocks();
  });

  it('starting twice creates only one handle', async () => {
    const { result } = renderHook(() => useSync());

    await act(async () => {
      await result.current.initializeSync('doctor-1');
    });

    await act(async () => {
      const first = result.current.syncWithPeer('peer-1');
      const second = result.current.syncWithPeer('peer-2');
      await Promise.all([first, second]);
    });

    expect(service.syncWithPeer).toHaveBeenCalledTimes(1);
    expect(service.syncWithPeer).toHaveBeenCalledWith('peer-1');
  });

  it('logout cancels the active handle', () => {
    cancelSync();
    expect(service.cancelSync).toHaveBeenCalledTimes(1);
  });
});
