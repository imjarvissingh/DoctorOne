/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  // NestJS 12 ships ES modules; Jest loads them with require(esm) on Node 24.9+.
  transform: { '^.+\\.ts$': ['ts-jest', { diagnostics: { ignoreCodes: [151002] } }] },
  roots: ['<rootDir>/test'],
  testTimeout: 30000,
};
