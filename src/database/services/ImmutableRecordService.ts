import CryptoJS from 'crypto-js';
import { BaseDocument } from '../types/pouchdb';
import { decryptString, encryptString } from '../../crypto/recordCrypto';
import { getEncryptionKeySync, getOrCreateEncryptionKey } from '../../security/encryptionKey';

export interface ImmutableRecordOptions {
  enableVersioning: boolean;
  maxRevisions: number;
  autoCompact: boolean;
  enableCompression: boolean;
  enableEncryption: boolean;
}

export class ImmutableRecordService {
  private static instance: ImmutableRecordService;
  private options: ImmutableRecordOptions;

  constructor(options: Partial<ImmutableRecordOptions> = {}) {
    this.options = {
      enableVersioning: true,
      maxRevisions: 10,
      autoCompact: true,
      enableCompression: false,
      enableEncryption: false,
      ...options,
    };
  }

  static getInstance(options?: Partial<ImmutableRecordOptions>): ImmutableRecordService {
    if (!ImmutableRecordService.instance) {
      ImmutableRecordService.instance = new ImmutableRecordService(options);
    }
    return ImmutableRecordService.instance;
  }

  /**
   * Generate content hash for immutability
   *
   * Uses SHA-256 from crypto-js so the digest is identical on web and native.
   * (The previous 32-bit integer fallback collided easily, which defeats the
   * point of content-addressed records.)
   */
  async generateContentHash(content: any): Promise<string> {
    const contentString = JSON.stringify(content);
    return CryptoJS.SHA256(contentString).toString(CryptoJS.enc.Hex);
  }

  /**
   * Generate document ID based on type and content hash
   */
  generateDocumentId(type: string, contentHash: string): string {
    return `${type}_${contentHash}`;
  }

  /**
   * Check if two documents have the same content
   */
  async isContentEqual(doc1: any, doc2: any): Promise<boolean> {
    const hash1 = await this.generateContentHash(doc1);
    const hash2 = await this.generateContentHash(doc2);
    return hash1 === hash2;
  }

  /**
   * Create a new version of a document
   */
  async createVersion<T extends BaseDocument>(
    originalDoc: T,
    updates: Partial<T>
  ): Promise<T> {
    if (!this.options.enableVersioning) {
      throw new Error('Versioning is disabled');
    }

    const newContent = {
      ...originalDoc,
      ...updates,
      updatedAt: new Date(),
    };

    const contentHash = await this.generateContentHash(newContent);
    const documentId = this.generateDocumentId(originalDoc.type, contentHash);

    return {
      ...newContent,
      _id: documentId,
      contentHash,
      parentHash: originalDoc.contentHash,
    } as T;
  }

  /**
   * Compress content if enabled
   */
  compressContent(content: string): string {
    if (!this.options.enableCompression) {
      return content;
    }

    try {
      // Simple compression example - in production, use a proper compression library
      return Buffer.from(content).toString('base64');
    } catch (error) {
      console.warn('Failed to compress content:', error);
      return content;
    }
  }

  /**
   * Decompress content
   */
  decompressContent(compressedContent: string): string {
    if (!this.options.enableCompression) {
      return compressedContent;
    }

    try {
      // Simple decompression example
      return Buffer.from(compressedContent, 'base64').toString();
    } catch (error) {
      console.warn('Failed to decompress content:', error);
      return compressedContent;
    }
  }

  /**
   * Encrypt content when encryption is enabled.
   *
   * AES-256-CBC + HMAC-SHA256 (see `src/crypto/recordCrypto.ts`). The key comes
   * from the platform secure store and is generated on first use. If it cannot
   * be obtained or stored this throws - it never returns plaintext.
   */
  async encryptContent(content: string, key?: string): Promise<string> {
    if (!this.options.enableEncryption) {
      return content;
    }

    const encryptionKey = key ?? (await getOrCreateEncryptionKey());
    return encryptString(content, encryptionKey);
  }

  /**
   * Decrypt content produced by `encryptContent`.
   *
   * Throws when encryption is enabled but the device key is missing, and throws
   * when the payload fails its integrity check. There is no fail-open path.
   */
  async decryptContent(encryptedContent: string, key?: string): Promise<string> {
    if (!this.options.enableEncryption) {
      return encryptedContent;
    }

    const encryptionKey = key ?? getEncryptionKeySync();
    if (!encryptionKey) {
      throw new Error('Encryption is enabled but no encryption key is available.');
    }

    return decryptString(encryptedContent, encryptionKey);
  }

  /**
   * Get document history (parent-child relationships)
   */
  async getDocumentHistory<T extends BaseDocument>(
    documentId: string,
    getDocument: (id: string) => Promise<T | null>
  ): Promise<T[]> {
    const history: T[] = [];
    let currentDoc = await getDocument(documentId);

    while (currentDoc) {
      history.unshift(currentDoc); // Add to beginning to maintain chronological order
      
      if (!currentDoc.parentHash) {
        break;
      }

      // Find parent document by content hash
      const parentId = this.generateDocumentId(currentDoc.type, currentDoc.parentHash);
      currentDoc = await getDocument(parentId);
    }

    return history;
  }

  /**
   * Compact document revisions
   */
  async compactRevisions<T extends BaseDocument>(
    documents: T[]
  ): Promise<T[]> {
    if (!this.options.autoCompact) {
      return documents;
    }

    // Keep only the latest N revisions
    return documents.slice(-this.options.maxRevisions);
  }

  /**
   * Validate document integrity
   */
  async validateDocumentIntegrity<T extends BaseDocument>(doc: T): Promise<boolean> {
    if (!doc.contentHash) {
      return false;
    }

    // Remove hash-related fields before generating hash
    const { _id, _rev, contentHash, parentHash, ...content } = doc;
    const calculatedHash = await this.generateContentHash(content);

    return calculatedHash === contentHash;
  }

  /**
   * Detect duplicate content
   */
  findDuplicateDocuments<T extends BaseDocument>(documents: T[]): Map<string, T[]> {
    const duplicates = new Map<string, T[]>();

    for (const doc of documents) {
      if (!doc.contentHash) {
        continue;
      }

      if (!duplicates.has(doc.contentHash)) {
        duplicates.set(doc.contentHash, []);
      }

      duplicates.get(doc.contentHash)!.push(doc);
    }

    // Remove entries with only one document (no duplicates)
    for (const [hash, docs] of duplicates) {
      if (docs.length <= 1) {
        duplicates.delete(hash);
      }
    }

    return duplicates;
  }

  /**
   * Calculate document size
   */
  calculateDocumentSize(doc: BaseDocument): number {
    return Buffer.byteLength(JSON.stringify(doc), 'utf8');
  }

  /**
   * Get storage statistics
   */
  getStorageStats(documents: BaseDocument[]): {
    totalDocuments: number;
    totalSize: number;
    averageSize: number;
    duplicates: number;
    uniqueDocuments: number;
  } {
    const totalDocuments = documents.length;
    const totalSize = documents.reduce((sum, doc) => sum + this.calculateDocumentSize(doc), 0);
    const averageSize = totalDocuments > 0 ? totalSize / totalDocuments : 0;
    const duplicates = this.findDuplicateDocuments(documents).size;
    const uniqueDocuments = totalDocuments - duplicates;

    return {
      totalDocuments,
      totalSize,
      averageSize,
      duplicates,
      uniqueDocuments,
    };
  }
}