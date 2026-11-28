/** @type {import('jest').Config} */
module.exports = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '.',
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.ts$': 'ts-jest',
    '^.+\\.js$': '<rootDir>/jest-esm-transformer.cjs',
  },
  transformIgnorePatterns: [
    'node_modules[/\\\\](?!\\.pnpm[/\\\\](@nestjs\\+|jose@|path-to-regexp@)|@nestjs[/\\\\]|jose[/\\\\]|path-to-regexp[/\\\\])',
  ],
  testEnvironment: 'node',
  moduleNameMapper: {
    '^@ruvlora/shared$': '<rootDir>/../../packages/shared/src/index.ts',
  },
};
