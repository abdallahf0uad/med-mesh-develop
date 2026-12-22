/** Jest configuration for MedMesh (PROMPT 6). */
module.exports = {
  preset: 'jest-expo',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  testEnvironment: 'node',
  testMatch: [
    '<rootDir>/tests/jest/**/*.test.js',
    '<rootDir>/tests/jest/**/*.test.ts',
    '<rootDir>/tests/jest/**/*.test.tsx',
  ],
  testPathIgnorePatterns: [
    '/node_modules/',
    '/tests/helpers/',
    '/tests/mocks/',
  ],
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|@react-native-async-storage|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|expo-router|react-navigation|@react-navigation/.*|@unimodules/.*|unimodules|sentry-expo|native-base|react-native-svg|pouchdb.*|crypto-js))',
  ],
  collectCoverageFrom: [
    'src/**/*.{ts,tsx,js}',
    '!src/**/*.d.ts',
    '!src/**/__tests__/**',
  ],
  coveragePathIgnorePatterns: ['/node_modules/'],
};
