# MedMesh Database Design Document

## 1. Executive Summary

MedMesh is a decentralized, peer-to-peer medical record system that enables seamless offline syncing between doctors and patients using Bluetooth/WiFi Direct connectivity. This document outlines the database architecture, sync model, and implementation strategy for adding robust database functionality to the existing React Native application.

## 2. Architecture Overview

### 2.1 Core Principles
- **Offline-First**: All data stored locally, sync when connected
- **Immutable Records**: Medical records cannot be edited after creation; synced records cannot be deleted
- **Hash-Based Deduplication**: Content-based document IDs prevent duplicate records
- **Set Union Sync**: Simple record sharing without complex conflict resolution
- **Doctor-Controlled Merges**: Only doctors can merge/split patient identities
- **Cross-Platform Compatibility**: Same database API on web and mobile

### 2.2 Technology Stack
- **Database**: PouchDB for cross-platform document storage
- **Storage**: MMKV for session data and preferences
- **Sync**: Custom peer-to-peer implementation using PouchDB as local storage only
- **Security**: Password protection for sensitive operations
- **Platform**: React Native with Expo for mobile, React Native Web for web

### 2.3 Technology Rationale

**Why PouchDB?**
- **Cross-Platform API**: Identical interface on web (`pouchdb-browser`) and mobile (`pouchdb-adapter-react-native-sqlite`)
- **Testing Parity**: Same database behavior enables testing identical functionality across platforms
- **Offline-First Design**: Built for local-first applications with sync capabilities
- **Document-Based Model**: Natural fit for medical record structure
- **Proven Reliability**: Battle-tested in production applications

**PouchDB Feature Constraints:**
We deliberately **exclude** certain PouchDB features to maintain our architectural goals:
- ❌ **CouchDB Replication**: No central server sync
- ❌ **Automatic Conflict Resolution**: Custom immutable record approach instead
- ❌ **Real-time Continuous Sync**: Manual, user-controlled sync sessions only
- ❌ **Multi-Master Replication**: Set union model with doctor-controlled merges

**PouchDB Features We Use:**
- ✅ **Local Document Storage**: Reliable persistence with automatic indexing
- ✅ **Revision Tracking**: `_rev` system for our custom immutable logic
- ✅ **Change Events**: `db.changes()` for detecting unsynced records
- ✅ **Content-Based Deduplication**: Using `_id` with content hashes
- ✅ **Mango Queries**: Efficient querying with built-in indexes

## 3. Database Schema

### 3.1 Document-Based Structure

PouchDB uses a document-based NoSQL structure rather than relational tables. Each document is a JSON object with a unique `_id` and automatic revision tracking via `_rev`.

#### User Document
```typescript
interface UserDocument {
  _id: string;                    // Format: "user_<content_hash>"
  _rev?: string;                  // PouchDB revision identifier
  type: 'user';                   // Document type discriminator
  name: string;                   // Display name
  role: 'patient' | 'doctor';    // User role
  deviceId: string;               // Hardware identifier
  isActive: boolean;              // Whether this user is active
  createdAt: Date;                // Creation timestamp
  updatedAt: Date;                // Last modification
  createdBy: string;              // Device ID of creator
  contentHash: string;            // SHA256 of content for deduplication
}
```

#### Patient Document
```typescript
interface PatientDocument {
  _id: string;                    // Format: "patient_<content_hash>"
  _rev?: string;                  // PouchDB revision identifier
  type: 'patient';                // Document type discriminator
  name: string;                   // Patient display name
  dateOfBirth?: Date;             // For disambiguation
  patientIdentifiers: {           // Multiple identification methods
    type: 'email' | 'phone' | 'medical_id' | 'other';
    value: string;
  }[];
  metadata?: {                    // Optional patient metadata
    notes?: string;
    tags?: string[];
  };
  recordCount: number;            // Number of medical records
  lastRecordDate?: Date;          // Most recent record timestamp
  createdAt: Date;                // Creation timestamp
  updatedAt: Date;                // Last modification
  createdBy: string;              // User ID who created patient
  contentHash: string;            // SHA256 of content for deduplication
}
```

#### Medical Record Document
```typescript
interface MedicalRecordDocument {
  _id: string;                    // Format: "medical_record_<content_hash>"
  _rev?: string;                  // PouchDB revision identifier
  type: 'medical_record';         // Document type discriminator
  patientId: string;              // Reference to PatientDocument._id
  patientName: string;            // Denormalized for search efficiency
  content: {                      // Rich content structure
    type: 'diagnosis' | 'prescription' | 'test' | 'note';
    title: string;
    description: string;
    data?: any;                   // Type-specific data
    attachments?: {               // File attachments
      name: string;
      type: string;
      size: number;
      hash: string;
    }[];
  };
  author: {                       // Author information
    type: 'doctor' | 'patient';
    id: string;                   // UserDocument._id
    name: string;                 // Denormalized author name
  };
  sourceDeviceId: string;         // Origin device identifier
  parentHash?: string;            // Previous version hash (for updates)
  isEncrypted: boolean;           // Encryption status
  encryptionKeyId?: string;       // Encryption key identifier
  isCompressed: boolean;          // Compression status
  createdAt: Date;                // Creation timestamp
  updatedAt: Date;                // Last modification
  createdBy: string;              // Device ID of creator
  contentHash: string;            // SHA256 of content for deduplication
}
```

#### Sync Operation Document
```typescript
interface SyncOperationDocument {
  _id: string;                    // Format: "sync_operation_<content_hash>"
  _rev?: string;                  // PouchDB revision identifier
  type: 'sync_operation';         // Document type discriminator
  operationType: 'merge' | 'split'; // Operation type
  affectedRecords: {              // Records affected by operation
    recordId: string;
    patientId: string;
    action: 'moved' | 'copied';
  }[];
  sourceDeviceId: string;         // Device that performed operation
  targetDeviceId?: string;        // Target device (if applicable)
  reason?: string;                // Operation reason
  status: 'pending' | 'completed' | 'failed'; // Operation status
  createdAt: Date;                // Creation timestamp
  updatedAt: Date;                // Last modification
  createdBy: string;              // User who performed operation
  contentHash: string;            // SHA256 of content for deduplication
}
```

#### Sync Metadata Document
```typescript
interface SyncMetadataDocument {
  _id: string;                    // Format: "sync_metadata_<session_id>"
  _rev?: string;                  // PouchDB revision identifier
  type: 'sync_metadata';          // Document type discriminator
  syncSessionId: string;          // Unique session identifier
  syncedRecords: string[];        // Array of synced document IDs
  targetDeviceId: string;         // Device synced with
  syncStatus: 'pending' | 'in_progress' | 'completed' | 'failed';
  errorDetails?: string;          // Error information if failed
  syncTimestamp: Date;            // When sync occurred
  createdAt: Date;                // Creation timestamp
  updatedAt: Date;                // Last modification
  createdBy: string;              // Device ID
  contentHash: string;            // SHA256 of content for deduplication
}
```

### 3.2 Database Indexes

PouchDB uses Mango queries with defined indexes for efficient querying:

```typescript
// Index definitions for PouchDB
const DATABASE_INDEXES = [
  {
    ddoc: 'patients',
    name: 'patient-index',
    index: { fields: ['type', 'name', 'createdAt'] }
  },
  {
    ddoc: 'medical-records',
    name: 'record-patient-index', 
    index: { fields: ['type', 'patientId', 'createdAt'] }
  },
  {
    ddoc: 'medical-records',
    name: 'record-author-index',
    index: { fields: ['type', 'author.id', 'createdAt'] }
  },
  {
    ddoc: 'content-hash',
    name: 'hash-index',
    index: { fields: ['type', 'contentHash'] }
  },
  {
    ddoc: 'sync',
    name: 'sync-status-index',
    index: { fields: ['type', 'status', 'createdAt'] }
  }
];
```

### 3.3 Content-Based Deduplication Strategy

We leverage PouchDB's document ID system for content deduplication:

```typescript
// Document ID generation using content hash
function generateDocumentId(type: string, contentHash: string): string {
  return `${type}_${contentHash}`;
}

// PouchDB automatically rejects documents with duplicate _id
try {
  await db.put({
    _id: generateDocumentId('medical_record', contentHash),
    ...documentContent
  });
} catch (error) {
  if (error.status === 409) {
    // Document already exists - handle as duplicate
    return await db.get(generateDocumentId('medical_record', contentHash));
  }
  throw error;
}
```

This approach provides automatic deduplication at the storage level while maintaining our immutable record semantics.

### 3.4 Content Hash Migration (32-bit → SHA-256)

The content hash implementation was unified (PROMPT 2) onto a single SHA-256 based algorithm computed over the canonical JSON serialisation of the document content (see `src/utils/contentHash.ts`).

**Migration Note:** any records persisted by earlier builds that stored 32-bit hash identifiers must be re-hashed with the new SHA-256 algorithm. These legacy records are transparently re-hashed with their content on the next sync / next write, so the new content-addressed `_id` values (`<type>_<sha256hex>`) are adopted without manual data migration.

## 4. Data Models

### 4.1 User Identity (Abstract Interface)
```typescript
interface UserIdentity {
  id: string;
  name: string;
  role: 'patient' | 'doctor';
  deviceId: string;
  createdAt: Date;
  isDeviceOwner: boolean;
  isActive: boolean;
}

// Database-agnostic repository interface
interface UserRepository {
  getDeviceUser(deviceId: string): Promise<UserIdentity | null>;
  createOrUpdateUser(userData: Omit<UserIdentity, 'id' | 'createdAt'>): Promise<UserIdentity>;
  getUserRole(deviceId: string): Promise<'patient' | 'doctor' | null>;
}
```

### 4.2 Patient Identity (Abstract Interface)
```typescript
interface PatientIdentity {
  id: string;
  name: string;
  dateOfBirth?: Date;
  patientIdentifiers: Array<{
    type: 'email' | 'phone' | 'medical_id' | 'other';
    value: string;
  }>;
  metadata?: {
    notes?: string;
    tags?: string[];
  };
  recordCount: number;
  lastRecordDate?: Date;
  createdAt: Date;
  createdBy: string;
}

// Database-agnostic repository interface
interface PatientRepository {
  createPatient(patientData: Omit<PatientIdentity, 'id' | 'createdAt' | 'recordCount'>): Promise<PatientIdentity>;
  getPatient(id: string): Promise<PatientIdentity | null>;
  getAllPatients(): Promise<PatientIdentity[]>;
  updatePatient(id: string, updates: Partial<PatientIdentity>): Promise<PatientIdentity>;
  deletePatient(id: string): Promise<boolean>;
  searchPatients(query: string): Promise<PatientIdentity[]>;
}
```

### 4.3 Medical Record (Abstract Interface)
```typescript
interface MedicalRecord {
  id: string;
  patientId: string;
  contentHash: string;  // SHA256 of content for deduplication
  content: {
    type: 'diagnosis' | 'prescription' | 'test' | 'note';
    title: string;
    description: string;
    data?: any;
    attachments?: Array<{
      name: string;
      type: string;
      size: number;
      hash: string;
    }>;
  };
  author: {
    type: 'doctor' | 'patient';
    id: string;
    name: string;
  };
  recordType: 'diagnosis' | 'prescription' | 'test' | 'note';
  createdAt: Date;
  sourceDeviceId: string;
  parentHash?: string;  // For immutable versioning
  isSynced: boolean;
}

// Database-agnostic repository interface
interface MedicalRecordRepository {
  createRecord(recordData: Omit<MedicalRecord, 'id' | 'createdAt' | 'contentHash'>): Promise<MedicalRecord>;
  getRecord(id: string): Promise<MedicalRecord | null>;
  getRecordsByPatient(patientId: string): Promise<MedicalRecord[]>;
  updateRecord(id: string, content: Partial<MedicalRecord['content']>): Promise<MedicalRecord>; // Creates new version
  deleteRecord(id: string): Promise<boolean>;
  getUnsyncedRecords(): Promise<MedicalRecord[]>;
  checkContentHashExists(hash: string): Promise<boolean>;
  getRecordsByAuthor(authorId: string): Promise<MedicalRecord[]>;
}
```

### 4.4 Sync Operations (Abstract Interface)
```typescript
interface SyncOperation {
  id: string;
  operationType: 'merge' | 'split';
  fromPatientId: string;
  toPatientId?: string;  // Only for merges
  affectedRecords: Array<{
    recordId: string;
    patientId: string;
    action: 'moved' | 'copied';
  }>;
  performedBy: string;
  performedAt: Date;
  reason?: string;
  isSynced: boolean;
  status: 'pending' | 'completed' | 'failed';
}

// Database-agnostic repository interface
interface SyncOperationRepository {
  createMergeOperation(
    fromPatientId: string,
    toPatientId: string,
    recordIds: string[],
    performedBy: string,
    reason?: string
  ): Promise<SyncOperation>;
  createSplitOperation(
    patientId: string,
    recordIds: string[],
    performedBy: string,
    reason?: string
  ): Promise<SyncOperation>;
  getOperation(id: string): Promise<SyncOperation | null>;
  getUnsyncedOperations(): Promise<SyncOperation[]>;
  markOperationSynced(id: string): Promise<boolean>;
}
```

### 4.5 Database Abstraction Layer

These abstract interfaces allow us to swap database implementations while maintaining the same business logic:

```typescript
// Main database service interface
interface DatabaseService {
  initialize(): Promise<void>;
  isInitialized(): boolean;
  
  // Repository access
  getUserRepository(): UserRepository;
  getPatientRepository(): PatientRepository;
  getMedicalRecordRepository(): MedicalRecordRepository;
  getSyncOperationRepository(): SyncOperationRepository;
  
  // Sync operations
  getUnsyncedDocuments(): Promise<Array<{type: string, document: any}>>;
  markDocumentsSynced(documentIds: string[]): Promise<void>;
  
  // Maintenance
  compact(): Promise<void>;
  close(): Promise<void>;
}
```

**Migration Strategy:**
- All business logic uses these abstract interfaces
- PouchDB implementation: `PouchDatabaseService` implements `DatabaseService`
- Future SQLite implementation: `SqliteDatabaseService` implements `DatabaseService`
- Zero business logic changes required when switching database engines

## 5. Sync Protocol

### 5.1 Hybrid Sync Architecture

Our sync approach combines PouchDB for local storage with custom peer-to-peer communication:

```
┌─────────────────┐    Bluetooth/WiFi    ┌─────────────────┐
│   Device A      │ ◄─────────────────► │   Device B      │
│                 │                     │                 │
│ ┌─────────────┐ │                     │ ┌─────────────┐ │
│ │  PouchDB    │ │  Custom Messages   │ │  PouchDB    │ │
│ │ (Local DB)  │ │ ◄─────────────────► │ │ (Local DB)  │ │
│ └─────────────┘ │                     │ └─────────────┘ │
│                 │                     │                 │
│ ┌─────────────┐ │                     │ ┌─────────────┐ │
│ │Sync Service │ │                     │ │Sync Service │ │
│ │(Custom Logic)│ │                     │ │(Custom Logic)│ │
│ └─────────────┘ │                     │ └─────────────┘ │
└─────────────────┘                     └─────────────────┘
```

**Platform Constraints:**
- **Mobile**: Full Bluetooth sync with nearby devices
- **Web**: Record management + simulated sync for testing
- **Cross-Platform**: Same database API and business logic

### 5.2 Connection States
```
Disconnected → Discovering → Connected → Authenticating → Syncing → Synced
```

**Platform-Specific Behaviors:**
- **Mobile**: Uses `expo-nearby-connections` for peer discovery
- **Web**: Uses WebRTC or simulated connections for testing
- **Both**: Same sync protocol and data structures

### 5.3 Custom Sync Message Format

We implement custom sync messages rather than using PouchDB's built-in sync:

```typescript
interface SyncMessage {
  type: 'sync_request' | 'sync_hash_exchange' | 'sync_data_request' | 'sync_data' | 'sync_complete' | 'sync_error';
  deviceId: string;
  userId: string;
  timestamp: number;
  sessionId: string;  // Unique sync session identifier
  
  // Data payload varies by message type
  data?: {
    // Hash exchange phase
    contentHashes?: Array<{
      type: string;
      hash: string;
      documentId: string;
      lastModified: Date;
    }>;
    
    // Data transfer phase
    documents?: Array<{
      type: string;
      document: any;  // Full PouchDB document
    }>;
    
    // Sync metadata
    syncOperations?: SyncOperation[];
    syncMetadata?: {
      sessionId: string;
      totalRecords: number;
      transferredRecords: number;
    };
  };
  
  error?: string;
  
  // Platform-specific metadata
  platform: 'mobile' | 'web';
  capabilities: string[];  // ['bluetooth', 'wifi', 'web']
}
```

### 5.4 Sync Algorithm (Custom Implementation)

Our algorithm uses PouchDB for storage but implements custom sync logic:

1. **Connection Establishment**
   - Device discovery (Bluetooth on mobile, simulated on web)
   - Authentication with password verification
   - Sync session establishment

2. **Hash Exchange Phase**
   ```typescript
   // Use PouchDB changes feed to identify modifications
   const changes = await db.changes({
     since: lastSyncSequence,
     include_docs: false,  // Only need metadata
     filter: '_view'  // Custom filter for unsynced documents
   });
   
   // Extract content hashes for exchange
   const contentHashes = changes.results.map(change => ({
     type: change.doc?.type,
     hash: change.doc?.contentHash,
     documentId: change.id,
     lastModified: change.doc?.updatedAt
   }));
   ```

3. **Missing Records Identification**
   ```typescript
   // Compare local vs remote hashes
   const missingHashes = remoteHashes.filter(remote => 
     !localHashes.some(local => 
       local.type === remote.type && local.hash === remote.hash
     )
   );
   
   // Request missing documents
   const dataRequest = {
     type: 'sync_data_request',
     data: { requestedHashes: missingHashes }
   };
   ```

4. **Data Transfer Phase**
   ```typescript
   // Transfer full documents for missing hashes
   for (const hash of requestedHashes) {
     const document = await db.get(hash.documentId);
     // Send document via custom transport
   }
   ```

5. **Immutable Document Storage**
   ```typescript
   // Store received documents using content-based _id
   try {
     await db.put(receivedDocument);
   } catch (error) {
     if (error.status === 409) {
       // Document already exists (duplicate content) - skip
       console.log('Duplicate content detected, skipping');
     } else {
       throw error;
     }
   }
   ```

6. **Sync Completion**
   - Update sync metadata
   - Mark session as complete
   - Compact database if needed

### 5.5 PouchDB Integration Points

**Using PouchDB Features:**
- `db.changes()` for detecting local modifications
- `db.bulkDocs()` for efficient batch operations
- Content-based `_id` for automatic deduplication
- Mango queries for finding unsynced documents

**Custom Logic Layer:**
- Device discovery and connection management
- Authentication and session management
- Message serialization and transport
- Business rules for merge/split operations

### 5.6 Sync Preview

Before executing sync, show users:
- **Records to be added**: Missing documents from remote device
- **Operations to be applied**: Merge/split operations to execute
- **Conflict status**: Always "No conflicts" due to immutable records
- **Transfer size**: Estimated data transfer amount
- **Duration estimate**: Based on record count and connection type

### 5.7 Platform-Specific Sync Behavior

**Mobile (Full Sync):**
```typescript
// Real Bluetooth/WiFi Direct connections
const nearbyConnections = new NearbyConnectionManager();
await nearbyConnections.startDiscovery('medmesh-sync');
await nearbyConnections.connectToDevice(deviceId);
await performSyncSession(deviceId);
```

**Web (Testing Mode):**
```typescript
// Simulated sync for testing
const simulatedConnection = new WebSyncSimulator();
await simulatedConnection.simulateSyncWith(mockDeviceData);
// Allows testing identical sync logic without physical devices
```

This hybrid approach gives us cross-platform compatibility while maintaining our custom sync semantics and security model.

## 6. Security Model

### 6.1 Authentication
- **Password Protection**: Sync operations require password verification
- **Device Authentication**: Each device has unique identifier
- **Session Security**: Temporary sync session tokens
- **Role-Based Access**: Different permissions for patients vs doctors

### 6.2 Data Protection
- **Local Storage**: PouchDB stores data locally with device-level encryption
- **Content Integrity**: SHA-256 hashing ensures data integrity
- **Audit Trail**: Complete history through sync operations and document versions
- **Immutable Records**: Medical records cannot be altered after creation
- **Deletion Policy**: Records that have been synced cannot be deleted. Unsynced local records may be deleted locally and placed in a local-only trash for undo (never synced).

### 6.3 Access Control
- **Patients**: View own records only (read-only access)
- **Doctors**: View patient records, add records, perform merge/split operations
- **Device Owners**: Manage device user profile and settings
- **Sync Permissions**: Only authorized users can initiate sync sessions

### 6.4 PouchDB Security Considerations

**Data at Rest:**
- PouchDB databases are stored in the device's secure storage
- Relies on platform-level encryption (iOS Keychain, Android Keystore)
- No additional encryption layer implemented (simplified for current scope)

**Data in Transit:**
- Custom sync messages over Bluetooth/WiFi
- Password-based authentication before data exchange
- No end-to-end encryption (future enhancement consideration)

**Access Control Implementation:**
```typescript
interface SecurityContext {
  currentUser: UserIdentity;
  deviceRole: 'patient' | 'doctor';
  hasPermission(operation: string): boolean;
}

class SecurityService {
  canUserSync(user: UserIdentity): boolean {
    return user.isActive && user.role !== undefined;
  }
  
  canUserMergePatients(user: UserIdentity): boolean {
    return user.role === 'doctor';
  }
  
  canUserViewRecords(user: UserIdentity, patientId: string): boolean {
    return user.role === 'doctor' || this.isOwner(user, patientId);
  }
}
```

## 7. Implementation Strategy

### 7.1 Phase 1: Database Foundation ✅
- **Completed**: PouchDB dependencies installed (`pouchdb-browser`, `pouchdb-adapter-react-native-sqlite`, `pouchdb-find`)
- **Completed**: Document-based schema design with TypeScript interfaces
- **Completed**: Basic CRUD operations via repository pattern
- **Completed**: PouchDB service layer with immutable record support

### 7.2 Phase 2: User Management ✅
- **Completed**: User onboarding flow with role selection
- **Completed**: Device user registration with PouchDB storage
- **Completed**: User and Database context providers
- **Completed**: Authentication integration with existing system

### 7.3 Phase 3: Core Features 🔄
- **Completed**: Medical record creation with content hashing
- **Completed**: Patient management with PouchDB repositories
- **In Progress**: Component integration with PouchDB data layer
- **Pending**: Update patient/doctor views to use real database records
- **Pending**: Replace remaining mock data with database records

### 7.4 Phase 4: Sync Implementation ⏳
- **Pending**: Custom sync protocol implementation (not PouchDB sync)
- **Pending**: Hash exchange and missing record identification
- **Pending**: Integration with existing NearbyConnectionManager
- **Pending**: Sync preview functionality
- **Pending**: Platform-specific sync behavior (mobile vs web)

### 7.5 Phase 5: Advanced Features ⏳
- **Pending**: Merge/split operations implementation
- **Pending**: Audit logging via sync metadata
- **Pending**: Performance optimization and database compaction
- **Pending**: Comprehensive testing and validation
- **Pending**: Web compatibility testing

### 7.6 Current Implementation Status

**✅ Completed Components:**
- `PouchDatabaseService`: Main database service with singleton pattern
- `ImmutableRecordService`: Content hashing and version management
- Repository pattern: `PouchUserRepository`, `PouchPatientRepository`, `PouchMedicalRecordRepository`
- Database context providers for React integration
- Content-based deduplication using PouchDB `_id` system
- Web compatibility layer with stub implementations

**🔄 In Progress Components:**
- Component integration with real database data
- Hook implementations (`useDatabase`, `useSync`)
- Cross-platform testing setup

**⏳ Pending Implementation:**
- Custom sync protocol (Bluetooth on mobile, simulated on web)
- Merge/split operations for patient identity management
- Comprehensive error handling and validation
- Performance optimization and database maintenance

### 7.7 Migration Path from Current Implementation

The current codebase follows the design principles outlined in this document:

1. **Database Abstraction**: While currently implemented with PouchDB, the repository pattern allows future migration
2. **Immutable Records**: Content-based deduplication is implemented using PouchDB's `_id` system
3. **Cross-Platform Compatibility**: Web and mobile use the same database interfaces
4. **Offline-First**: All data is stored locally with sync capabilities

The main remaining work is implementing the custom sync protocol and completing the integration with UI components.

## 8. File Structure

```
src/
├── database/
│   ├── types/
│   │   ├── pouchdb.ts     # PouchDB document types
│   │   └── index.ts       # Abstract database interfaces
│   ├── services/
│   │   ├── PouchDatabaseService.ts     # Main PouchDB service
│   │   ├── ImmutableRecordService.ts   # Content hashing service
│   │   └── DatabaseService.ts          # Abstract interface
│   ├── repositories/
│   │   ├── PouchUserRepository.ts      # User data access
│   │   ├── PouchPatientRepository.ts   # Patient data access
│   │   ├── PouchMedicalRecordRepository.ts # Medical records
│   │   └── index.ts                     # Repository exports
│   └── migrations/        # Database migrations (future)
├── context/
│   ├── DatabaseContext.tsx # Global database state
│   └── UserContext.tsx    # User management
├── hooks/
│   ├── useDatabase.ts     # Database hooks
│   └── useSync.ts         # Sync functionality
├── utils/
│   ├── crypto.ts          # Hashing utilities
│   └── sync.ts            # Sync protocol utilities
└── types/
    └── database.ts        # Legacy type definitions (deprecated)
```

### 8.1 Platform-Specific Files

**Web Platform:**
- `src/database/services/DatabaseService.web.ts` - Web-specific database service
- `src/database/repositories/*.web.ts` - Web stub implementations
- `src/utils/crypto.web.ts` - Web crypto utilities

**Mobile Platform:**
- `src/database/services/PouchDatabaseService.ts` - Uses React Native SQLite adapter
- `src/utils/crypto.ts` - Native crypto implementation

### 8.2 Database Abstraction Layers

```
┌─────────────────────────────────────┐
│        Business Logic               │
│  (Components, Hooks, Services)      │
└─────────────┬───────────────────────┘
              │
┌─────────────▼───────────────────────┐
│      Abstract Interfaces            │
│   (UserRepository, DatabaseService) │
└─────────────┬───────────────────────┘
              │
┌─────────────▼───────────────────────┐
│    PouchDB Implementation           │
│ (PouchUserRepository, etc.)        │
└─────────────┬───────────────────────┘
              │
┌─────────────▼───────────────────────┐
│         PouchDB Core                │
│   (Document Storage, Indexing)      │
└─────────────────────────────────────┘
```

## 8. Database Migration Strategy

### 8.1 Why Database Abstraction Matters

While we've chosen PouchDB for current implementation, the abstract interface pattern ensures we can migrate to alternative database technologies if needed:

**Migration Triggers:**
- Performance limitations with PouchDB
- Need for advanced querying capabilities
- Regulatory requirements for specific database technologies
- Platform ecosystem changes

### 8.2 Migration Process

**Step 1: Define Target Database**
```typescript
// Example: SQLite implementation
class SqliteDatabaseService implements DatabaseService {
  private sqliteDB: SQLiteDatabase;
  
  async initialize(): Promise<void> {
    // SQLite initialization
  }
  
  getUserRepository(): UserRepository {
    return new SqliteUserRepository(this.sqliteDB);
  }
  
  // ... other methods
}
```

**Step 2: Implement Repository Adapters**
```typescript
class SqliteUserRepository implements UserRepository {
  constructor(private db: SQLiteDatabase) {}
  
  async getDeviceUser(deviceId: string): Promise<UserIdentity | null> {
    // Convert PouchDB document model to SQLite relational model
    const row = await this.db.get('SELECT * FROM users WHERE device_id = ?', [deviceId]);
    return row ? this.mapRowToUser(row) : null;
  }
  
  // Implement other repository methods
}
```

**Step 3: Data Migration**
```typescript
class DatabaseMigrator {
  async migrateFromPouchToSQLite(pouchService: PouchDatabaseService, sqliteService: SqliteDatabaseService): Promise<void> {
    // Migrate users
    const pouchUserRepo = pouchService.getUserRepository();
    const sqliteUserRepo = sqliteService.getUserRepository();
    
    const users = await pouchUserRepo.getAllUsers();
    for (const user of users) {
      await sqliteUserRepo.createOrUpdateUser(user);
    }
    
    // Migrate patients, medical records, etc.
  }
}
```

**Step 4: Update Service Locator**
```typescript
// Simple factory pattern
class DatabaseServiceFactory {
  static create(type: 'pouchdb' | 'sqlite'): DatabaseService {
    switch (type) {
      case 'pouchdb':
        return new PouchDatabaseService();
      case 'sqlite':
        return new SqliteDatabaseService();
      default:
        throw new Error(`Unsupported database type: ${type}`);
    }
  }
}
```

### 8.3 Migration Considerations

**Data Model Translation:**
- PouchDB (document) → SQLite (relational) mapping
- Preserve content hashes and document IDs
- Maintain referential integrity

**Performance Impact:**
- Large dataset migration may take significant time
- Consider incremental migration strategies
- Provide rollback mechanisms

**Testing Requirements:**
- Comprehensive test coverage for both implementations
- Cross-validation of data integrity
- Performance benchmarking

**Version Compatibility:**
- Handle different app versions during migration
- Backward compatibility for older clients
- Forward compatibility planning

### 8.4 Current Implementation Flexibility

The existing PouchDB implementation already provides good foundation for future migration:

✅ **Already Abstracted:**
- Repository pattern with clear interfaces
- Service layer separation
- Type definitions independent of database

🔄 **Partially Abstracted:**
- Some PouchDB-specific code in business logic
- Sync implementation tied to PouchDB features

⏳ **Needs Abstraction:**
- Direct PouchDB calls in some components
- PouchDB-specific error handling
- Sync protocol implementation

This migration strategy ensures we're not locked into PouchDB while taking advantage of its capabilities today.

## 9. Future Considerations

### 9.1 Binary Data Support
- Separate table for binary attachments
- File path or blob storage
- Sync optimization for large files

### 9.2 Advanced Identity Management
- Biometric verification
- Multi-device per user
- Identity federation

### 9.3 Performance Optimizations
- Database indexing strategy
- Query optimization
- Memory management

### 9.4 Compliance Features
- HIPAA compliance measures
- Data retention policies
- Export/backup functionality

## 10. Testing Strategy

### 10.1 Testing Philosophy

Our testing approach must validate the hybrid PouchDB + custom sync architecture while ensuring cross-platform compatibility:

**Key Testing Principles:**
- **Immutable Record Validation**: Ensure content deduplication works correctly
- **Sync Protocol Testing**: Verify custom sync logic works on both platforms
- **Cross-Platform Parity**: Same behavior on web and mobile
- **Constraint Validation**: Test that PouchDB constraints are properly enforced

### 10.2 Unit Tests

#### Database Layer Tests
```typescript
describe('PouchDatabaseService', () => {
  test('should create documents with content-based IDs', async () => {
    const service = new PouchDatabaseService();
    await service.initialize();
    
    const doc1 = await service.createDocument({
      type: 'medical_record',
      content: 'Test content'
    });
    
    const doc2 = await service.createDocument({
      type: 'medical_record', 
      content: 'Test content' // Same content
    });
    
    // Should return same document (deduplication)
    expect(doc1._id).toEqual(doc2._id);
  });
  
  test('should maintain immutable record semantics', async () => {
    // Test that updates create new documents, not modify existing
  });
});

describe('ImmutableRecordService', () => {
  test('should generate consistent content hashes', async () => {
    const content = { type: 'test', data: 'example' };
    const hash1 = await service.generateContentHash(content);
    const hash2 = await service.generateContentHash(content);
    
    expect(hash1).toEqual(hash2);
  });
});
```

#### Repository Tests
```typescript
describe('PouchMedicalRecordRepository', () => {
  test('should prevent duplicate medical records', async () => {
    const recordData = {
      patientId: 'patient_123',
      content: { type: 'diagnosis', description: 'Test diagnosis' }
    };
    
    const record1 = await repository.createRecord(recordData);
    const record2 = await repository.createRecord(recordData);
    
    expect(record1._id).toEqual(record2._id);
  });
  
  test('should maintain parent-child relationships for updates', async () => {
    // Test versioning with parentHash references
  });
});
```

### 10.3 Integration Tests

#### Cross-Platform Sync Testing
```typescript
describe('Cross-Platform Sync', () => {
  test('should sync between mobile and web simulators', async () => {
    // Setup mobile device simulator
    const mobileDB = new PouchDatabaseService();
    await mobileDB.initialize();
    
    // Setup web device simulator  
    const webDB = new PouchDatabaseService();
    await webDB.initialize();
    
    // Create record on mobile
    const mobileRecord = await mobileDB.createDocument({
      type: 'medical_record',
      content: 'Mobile record'
    });
    
    // Simulate sync protocol
    const syncResult = await simulateSync(mobileDB, webDB);
    
    // Verify record appears on web
    const webRecord = await webDB.getDocument(mobileRecord._id);
    expect(webRecord).toBeTruthy();
    expect(webRecord.content).toEqual(mobileRecord.content);
  });
});
```

#### Sync Protocol Validation
```typescript
describe('Custom Sync Protocol', () => {
  test('should handle hash exchange correctly', async () => {
    const deviceA = createMockDevice();
    const deviceB = createMockDevice();
    
    // Create different records on each device
    await deviceA.createRecord('Record A');
    await deviceB.createRecord('Record B');
    
    // Execute hash exchange phase
    const hashExchange = await performHashExchange(deviceA, deviceB);
    
    // Verify both devices identify missing records
    expect(hashExchange.deviceAMissing).toContain('Record B');
    expect(hashExchange.deviceBMissing).toContain('Record A');
  });
  
  test('should validate immutable record constraints', async () => {
    // Test that sync respects immutable record rules
    // No conflicts should occur with same content
    // Different content should create separate records
  });
});
```

### 10.4 Performance Tests

#### Large Dataset Handling
```typescript
describe('Performance Tests', () => {
  test('should handle 10,000 medical records efficiently', async () => {
    const startTime = Date.now();
    
    // Create large dataset
    for (let i = 0; i < 10000; i++) {
      await db.createDocument({
        type: 'medical_record',
        content: `Record ${i}`,
        patientId: `patient_${i % 100}`
      });
    }
    
    const createTime = Date.now() - startTime;
    
    // Should complete within reasonable time
    expect(createTime).toBeLessThan(30000); // 30 seconds
    
    // Test query performance
    const queryStart = Date.now();
    const records = await db.findDocuments({
      type: 'medical_record',
      patientId: 'patient_1'
    });
    const queryTime = Date.now() - queryStart;
    
    expect(queryTime).toBeLessThan(1000); // 1 second
  });
  
  test('should maintain performance during sync', async () => {
    // Test sync performance with large datasets
  });
});
```

### 10.5 Platform-Specific Testing

#### Mobile Testing
- **Bluetooth Sync**: Real device testing with multiple phones/tablets
- **Connection Reliability**: Test sync interruptions and reconnections
- **Memory Management**: Monitor memory usage during large syncs
- **Background Processing**: Test sync behavior when app is backgrounded

#### Web Testing  
- **Simulated Sync**: Browser-based sync simulation for development
- **Cross-Browser Compatibility**: Chrome, Safari, Firefox testing
- **Local Storage Limits**: Test browser storage constraints
- **Offline Behavior**: Test offline-first functionality

#### Cross-Platform Validation
```typescript
describe('Cross-Platform Validation', () => {
  test('should produce identical results on web and mobile', async () => {
    const testData = {
      type: 'medical_record',
      content: { type: 'diagnosis', description: 'Cross-platform test' }
    };
    
    // Test on web implementation
    const webResult = await testOnWebPlatform(testData);
    
    // Test on mobile implementation  
    const mobileResult = await testOnMobilePlatform(testData);
    
    // Results should be identical
    expect(webResult.documentId).toEqual(mobileResult.documentId);
    expect(webResult.contentHash).toEqual(mobileResult.contentHash);
  });
});
```

### 10.6 Constraint Testing

#### PouchDB Constraints Validation
```typescript
describe('PouchDB Constraints', () => {
  test('should enforce content-based deduplication', async () => {
    // Verify that attempts to create duplicate content fail gracefully
  });
  
  test('should maintain document immutability', async () => {
    // Verify that document updates create new versions
  });
  
  test('should prevent use of excluded PouchDB features', async () => {
    // Verify that CouchDB replication is not used
    // Verify that automatic conflict resolution is disabled
  });
});
```

### 10.7 Test Infrastructure

#### Mock Implementations
- **MockSyncTransport**: Simulate Bluetooth connections for testing
- **MockNearbyConnections**: Test sync logic without physical devices
- **TestDataFactory**: Generate realistic test datasets

#### Test Utilities
```typescript
class DatabaseTestUtils {
  static async createTestDatabase(): Promise<PouchDatabaseService> {
    const db = new PouchDatabaseService();
    await db.initialize();
    return db;
  }
  
  static async populateTestData(db: PouchDatabaseService, count: number): Promise<void> {
    // Generate test medical records, patients, etc.
  }
  
  static async validateSyncIntegrity(source: PouchDatabaseService, target: PouchDatabaseService): Promise<boolean> {
    // Verify that sync maintained data integrity
  }
}
```

### 10.8 Continuous Integration

#### Automated Testing Pipeline
- **Unit Tests**: Run on every commit
- **Integration Tests**: Run on pull requests  
- **Performance Benchmarks**: Weekly automated runs
- **Cross-Platform Tests**: Test on both web and mobile simulators

#### Test Coverage Goals
- **Database Layer**: >95% code coverage
- **Sync Protocol**: >90% code coverage
- **Repository Layer**: >90% code coverage
- **Overall System**: >85% code coverage

This comprehensive testing strategy ensures our hybrid PouchDB architecture works correctly across platforms while maintaining our custom sync semantics and constraints.

## 11. Risk Assessment

### 11.1 Technical Risks
- SQLite limitations on mobile
- Sync performance with large datasets
- Device compatibility issues

### 11.2 Security Risks
- Data leakage through sync
- Unauthorized access to medical records
- Device loss or theft

### 11.3 Mitigation Strategies
- Regular security audits
- Data encryption at rest
- Comprehensive logging
- User education

## 12. Success Metrics

### 12.1 Technical Metrics
- Sync success rate (>99%)
- Database query performance (<100ms)
- Memory usage (<50MB for typical dataset)

### 12.2 User Experience Metrics
- Sync completion time (<30 seconds for 100 records)
- Error recovery success rate (>95%)
- User satisfaction with merge/split operations

## 13. Implementation Status

### 13.1 Current Implementation (PouchDB-Based)

✅ **Completed Components:**
- **Database Foundation**: PouchDB dependencies installed and configured
- **Document Schema**: Complete TypeScript interfaces for all document types
- **Repository Pattern**: Full implementation of all repository classes
- **Service Layer**: PouchDatabaseService with singleton pattern
- **Immutable Records**: Content hashing and deduplication implemented
- **User Management**: Complete user onboarding and authentication
- **Context Providers**: React contexts for database and user state
- **Web Compatibility**: Stub implementations for web platform

🔄 **In Progress Components:**
- **Component Integration**: UI components connecting to database layer
- **Hook Implementation**: useDatabase and useSync hooks
- **Cross-Platform Testing**: Web and mobile compatibility validation

⏳ **Pending Implementation:**
- **Custom Sync Protocol**: Hash exchange and data transfer logic
- **Bluetooth Integration**: Mobile-to-mobile sync via NearbyConnections
- **Merge/Split Operations**: Doctor-controlled patient identity management
- **Sync Preview UI**: User interface for sync preview and confirmation
- **Performance Optimization**: Database compaction and query optimization
- **Comprehensive Testing**: Unit, integration, and performance test suites

### 13.2 Architecture Compliance

**✅ Design Principles Implemented:**
- Offline-first architecture with local PouchDB storage
- Immutable medical records with content-based deduplication
- Cross-platform compatibility (web + mobile)
- Repository pattern for database abstraction
- Role-based access control (patient vs doctor permissions)

**🔄 Partially Implemented:**
- Set union sync model (infrastructure ready, protocol pending)
- Doctor-controlled merge/split operations (UI pending)

**⏳ Not Yet Implemented:**
- Peer-to-peer sync over Bluetooth
- Sync preview functionality
- Comprehensive audit logging

### 13.3 Key Architectural Decisions Validated

**✅ PouchDB Choice Confirmed:**
- Excellent cross-platform compatibility
- Robust content-based deduplication via `_id` system
- Strong TypeScript support
- Proven reliability in production environments

**✅ Constraint Approach Working:**
- Successfully excluded PouchDB sync features
- Custom sync protocol design is sound
- Immutable record semantics maintained
- Database abstraction layer enables future migration

**✅ Migration Strategy Proven:**
- Repository pattern provides clean abstraction
- Abstract interfaces defined for future database implementations
- Business logic remains database-agnostic

### 13.4 Next Development Priorities

**Phase 1: Complete Core Functionality**
1. Finish UI component integration with database
2. Implement remaining hook functionality
3. Add comprehensive error handling

**Phase 2: Implement Custom Sync**
1. Build sync protocol implementation
2. Integrate with NearbyConnectionManager
3. Add sync preview UI
4. Test cross-platform sync scenarios

**Phase 3: Advanced Features**
1. Implement merge/split operations
2. Add comprehensive audit logging
3. Performance optimization
4. Complete test coverage

### 13.5 Technical Debt and Improvements

**🔄 Current Technical Debt:**
- Some components still use mock data instead of database
- Incomplete error handling in repository methods
- Missing validation for some business rules
- Web implementations are stubs rather than full functionality

**⏳ Planned Improvements:**
- Comprehensive input validation
- Robust error recovery mechanisms
- Enhanced logging and monitoring
- Progressive Web App features for web platform

This updated design document accurately reflects the current PouchDB-based implementation while providing a clear roadmap for completing the remaining features. The architecture successfully balances cross-platform compatibility with our custom sync requirements and maintains flexibility for future database technology changes.

---

**Document Version:** 2.0  
**Created:** September 6, 2025  
**Last Updated:** October 12, 2025  
**Author:** Claude AI Assistant  
**Updates**: Migrated from SQLite/TypeORM to PouchDB architecture with comprehensive migration strategy and testing approach
