import { StorageService } from '../services/StorageService';
import { UserDocument, UserRepository as UserRepositoryInterface } from '../types/pouchdb';
import { UserRepository, User } from '../types';

export class PouchUserRepository implements UserRepository {
  private storage: StorageService;

  constructor() {
    this.storage = StorageService.getInstance();
  }

  async getDeviceUser(): Promise<User | null> {
    try {
      const storage = this.storage.getPouchService();
      const deviceUser = await storage.getDeviceUser() as UserDocument;

      if (!deviceUser) {
        return null;
      }

      return this.toUser(deviceUser);
    } catch (error) {
      console.error('Failed to get device user:', error);
      throw new Error('Failed to get device user');
    }
  }

  async createOrUpdateUser(userData: Omit<User, 'id' | 'createdAt'>): Promise<User> {
    try {
      const storage = this.storage.getPouchService();

      // Check if user already exists
      const existingUser = await storage.getDeviceUser() as UserDocument;

      if (existingUser) {
        // Update existing user by creating a new version
        const updatedUser: UserDocument = {
          _id: existingUser._id,
          _rev: existingUser._rev,
          type: 'user',
          createdAt: existingUser.createdAt,
          updatedAt: new Date(),
          createdBy: existingUser.createdBy,
          firstName: userData.firstName,
          middleName: userData.middleName,
          lastName: userData.lastName,
          role: userData.role,
          deviceId: userData.deviceId,
          isActive: true,
          dateOfBirth: userData.dateOfBirth,
          gender: userData.gender,
          phoneNumber: userData.phoneNumber,
          email: userData.email,
          address: userData.address,
          licenseNumber: userData.licenseNumber,
          specialty: userData.specialty,
          yearsOfExperience: userData.yearsOfExperience,
          hospitalClinic: userData.hospitalClinic,
          medicalLicense: userData.medicalLicense,
          certifications: userData.certifications,
          bio: userData.bio,
        };

        const updatedDoc = await storage.updateDocument(existingUser._id, updatedUser) as UserDocument;
        return this.toUser(updatedDoc);
      } else {
        // Create new user
        const createdDoc = await storage.createDocument({
          type: 'user',
          ...userData,
          isActive: true,
          createdBy: userData.deviceId,
        }) as UserDocument;

        return this.toUser(createdDoc);
      }
    } catch (error) {
      console.error('Failed to create or update user:', error);
      throw new Error('Failed to create or update user');
    }
  }

  async getUserRole(): Promise<'patient' | 'doctor' | null> {
    try {
      const user = await this.getDeviceUser();
      return user?.role || null;
    } catch (error) {
      console.error('Failed to get user role:', error);
      throw new Error('Failed to get user role');
    }
  }

  private toUser(doc: UserDocument): User {
    return {
      id: doc._id,
      firstName: doc.firstName,
      middleName: doc.middleName,
      lastName: doc.lastName,
      role: doc.role,
      deviceId: doc.deviceId,
      createdAt: doc.createdAt,
      dateOfBirth: doc.dateOfBirth,
      gender: doc.gender,
      phoneNumber: doc.phoneNumber,
      email: doc.email,
      address: doc.address,
      licenseNumber: doc.licenseNumber,
      specialty: doc.specialty,
      yearsOfExperience: doc.yearsOfExperience,
      hospitalClinic: doc.hospitalClinic,
      medicalLicense: doc.medicalLicense,
      certifications: doc.certifications,
      bio: doc.bio,
    };
  }

  async getAllUsers(): Promise<UserDocument[]> {
    try {
      const storage = this.storage.getPouchService();
      return await storage.findDocuments<UserDocument>({ type: 'user' });
    } catch (error) {
      console.error('Failed to get all users:', error);
      throw new Error('Failed to get all users');
    }
  }

  async deactivateUser(userId: string): Promise<UserDocument> {
    try {
      const storage = this.storage.getPouchService();
      return await storage.updateDocument(userId, { isActive: false }) as UserDocument;
    } catch (error) {
      console.error('Failed to deactivate user:', error);
      throw new Error('Failed to deactivate user');
    }
  }
}