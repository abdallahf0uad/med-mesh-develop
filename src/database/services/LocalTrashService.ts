import { MedicalRecordDocument } from '../types/pouchdb';

type TrashItem<T> = {
  id: string;
  deletedAt: string;
  record: T;
};

interface KeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

class InMemoryStore implements KeyValueStore {
  private data = new Map<string, string>();

  async getItem(key: string): Promise<string | null> {
    return this.data.get(key) ?? null;
  }

  async setItem(key: string, value: string): Promise<void> {
    this.data.set(key, value);
  }

  async removeItem(key: string): Promise<void> {
    this.data.delete(key);
  }
}

function createStore(): KeyValueStore {
  if (typeof window !== 'undefined' && window.localStorage) {
    const storage = window.localStorage;
    return {
      getItem: (key: string) => Promise.resolve(storage.getItem(key)),
      setItem: (key: string, value: string) => {
        storage.setItem(key, value);
        return Promise.resolve();
      },
      removeItem: (key: string) => {
        storage.removeItem(key);
        return Promise.resolve();
      },
    };
  }

  // React Native: AsyncStorage is the persistence engine used by the unified
  // PouchDB backend, so the trash service reuses it instead of a separate store.
  try {
    // Dynamically require AsyncStorage for React Native
    const AsyncStorageModule = require('@react-native-async-storage/async-storage');
    const storage: any = AsyncStorageModule?.default ?? AsyncStorageModule;

    if (storage && typeof storage.getItem === 'function') {
      return {
        getItem: (key: string) => Promise.resolve(storage.getItem(key)),
        setItem: (key: string, value: string) => storage.setItem(key, value).then(() => undefined),
        removeItem: (key: string) => storage.removeItem(key).then(() => undefined),
      };
    }
  } catch {
    // Ignore and fall back to in-memory store
  }

  return new InMemoryStore();
}

export class LocalTrashService {
  private static instance: LocalTrashService;
  private store: KeyValueStore;
  private readonly medicalRecordKey = 'medmesh_trash_medical_records_v1';

  private constructor() {
    this.store = createStore();
  }

  static getInstance(): LocalTrashService {
    if (!LocalTrashService.instance) {
      LocalTrashService.instance = new LocalTrashService();
    }
    return LocalTrashService.instance;
  }

  async addMedicalRecord(record: MedicalRecordDocument): Promise<void> {
    const items = await this.getMedicalRecordItems();
    items[record._id] = {
      id: record._id,
      deletedAt: new Date().toISOString(),
      record,
    };
    await this.saveMedicalRecordItems(items);
  }

  async restoreMedicalRecord(id: string): Promise<MedicalRecordDocument | null> {
    const items = await this.getMedicalRecordItems();
    const item = items[id];
    if (!item) {
      return null;
    }

    delete items[id];
    await this.saveMedicalRecordItems(items);
    return item.record;
  }

  async removeMedicalRecord(id: string): Promise<void> {
    const items = await this.getMedicalRecordItems();
    if (!items[id]) {
      return;
    }
    delete items[id];
    await this.saveMedicalRecordItems(items);
  }

  async listMedicalRecords(): Promise<TrashItem<MedicalRecordDocument>[]> {
    const items = await this.getMedicalRecordItems();
    return Object.values(items);
  }

  private async getMedicalRecordItems(): Promise<Record<string, TrashItem<MedicalRecordDocument>>> {
    const raw = await this.store.getItem(this.medicalRecordKey);
    if (!raw) {
      return {};
    }

    try {
      return JSON.parse(raw) as Record<string, TrashItem<MedicalRecordDocument>>;
    } catch {
      return {};
    }
  }

  private async saveMedicalRecordItems(items: Record<string, TrashItem<MedicalRecordDocument>>): Promise<void> {
    await this.store.setItem(this.medicalRecordKey, JSON.stringify(items));
  }
}

export default LocalTrashService;
