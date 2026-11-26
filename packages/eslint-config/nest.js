import baseConfig from './index.js';

export const nestConfig = [
  ...baseConfig,
  {
    rules: {
      // NestJS uses emitDecoratorMetadata for constructor DI, which requires runtime class imports.
      '@typescript-eslint/consistent-type-imports': 'off',
    },
  },
];

export default nestConfig;
