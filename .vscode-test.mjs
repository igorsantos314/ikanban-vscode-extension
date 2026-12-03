import { defineConfig } from '@vscode/test-cli';

export default defineConfig({
  files: 'out/test/**/*.test.js',
  version: '1.149.0',
  workspaceFolder: './src/test/fixtures/workspace',
  installExtensions: ['Dart-Code.dart-code'],
  mocha: {
    ui: 'tdd',
    timeout: 60000,
  },
});
