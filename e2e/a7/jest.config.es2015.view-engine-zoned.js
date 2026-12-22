module.exports = {
  preset: 'jest-preset-angular',
  // The preset's jsdom 13 throws when blur() returns focus to the window.
  testEnvironment: 'jsdom',
  maxWorkers: 1,
  setupFilesAfterEnv: ['<rootDir>/src/setup-jest.ts'],
  testURL: 'http://localhost',
  testMatch: ['<rootDir>/src/**/*.spec.ts'],
  modulePathIgnorePatterns: ['<rootDir>/dist/'],
  globals: {
    'ts-jest': {
      tsConfig: 'tsconfig.es2015.view-engine-zoned.spec.json',
    },
  },
};
