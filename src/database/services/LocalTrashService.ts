import { MedicalRecordDocument } from '../types/pouchdb';

type TrashItem<T> = {
  id: string;
  deletedAt: string;
  record: T;
};

interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

class InMemoryStore implements KeyValueStore {
  private data = new Map<string, string>();

  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }

  removeItem(key: string): void {
    this.data.delete(key);
  }
}

function createStore(): KeyValueStore {
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }

  try {
    // Dynamically load MMKV for React Native
    const mmkvModule = require('react-native-mmkv');
    if (mmkvModule?.MMKV) {
      const mmkv = new mmkvModule.MMKV();
      return {
        getItem: (key: string) => mmkv.getString(key) ?? null,
        setItem: (key: string, value: string) => mmkv.set(key, value),
        removeItem: (key: string) => mmkv.delete(key),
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

  addMedicalRecord(record: MedicalRecordDocument): void {
    const items = this.getMedicalRecordItems();
    items[record._id] = {
      id: record._id,
      deletedAt: new Date().toISOString(),
      record,
    };
    this.saveMedicalRecordItems(items);
  }

  restoreMedicalRecord(id: string): MedicalRecordDocument | null {
    const items = this.getMedicalRecordItems();
    const item = items[id];
    if (!item) {
      return null;
    }

    delete items[id];
    this.saveMedicalRecordItems(items);
    return item.record;
  }

  removeMedicalRecord(id: string): void {
    const items = this.getMedicalRecordItems();
    if (!items[id]) {
      return;
    }
    delete items[id];
    this.saveMedicalRecordItems(items);
  }

  listMedicalRecords(): TrashItem<MedicalRecordDocument>[] {
    const items = this.getMedicalRecordItems();
    return Object.values(items);
  }

  private getMedicalRecordItems(): Record<string, TrashItem<MedicalRecordDocument>> {
    const raw = this.store.getItem(this.medicalRecordKey);
    if (!raw) {
      return {};
    }

    try {
      return JSON.parse(raw) as Record<string, TrashItem<MedicalRecordDocument>>;
    } catch {
      return {};
    }
  }

  private saveMedicalRecordItems(items: Record<string, TrashItem<MedicalRecordDocument>>): void {
    this.store.setItem(this.medicalRecordKey, JSON.stringify(items));
  }
}

export default LocalTrashService;
