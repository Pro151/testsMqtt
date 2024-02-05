// Copyright (c) Litmus Automation Inc.

import * as dotenv from 'dotenv';

import { defineConfig } from 'cypress';
import { addCucumberPreprocessorPlugin } from '@badeball/cypress-cucumber-preprocessor';
import createBundler from '@bahmutov/cypress-esbuild-preprocessor';
import { createEsbuildPlugin } from '@badeball/cypress-cucumber-preprocessor/esbuild';

import log, { formatter as f } from './src/lib/log.js';
import { reportToConsole } from './src/lib/console.info.js';

//#region Tasks
import { consume, retrieve } from './src/tasks/kafka.js';
//#endregion

dotenv.config();

export default defineConfig({
  e2e: {
    video: false,
    baseUrl: process.env.TEST_URL,
    specPattern: ['tests/**/*.feature'],
    supportFile: 'src/steps/support/e2e.js',
    viewportWidth: 1440,
    viewportHeight: 900,
    fixturesFolder: 'assets',
    numTestsKeptInMemory: 1,
    defaultCommandTimeout: 20000,
    screenshotOnRunFailure: true,
    experimentalMemoryManagement: true,
    env: {
      ...process.env,
      wait1: 1000,
      wait2: 2000,
      waitShort: 4000,
      waitLong: 10000
    },
    async setupNodeEvents(on, config) {
      await addCucumberPreprocessorPlugin(on, config);
      on(
        'file:preprocessor',
        createBundler({ plugins: [createEsbuildPlugin(config)] })
      );

      on('before:run', async () => {
        log.info(f('Preparing ..'));
      });

      on('task', {
        kafkaSubscribe() {
          return consume();
        },
        kafkaDisconnect() {
          return retrieve();
        }
      });

      on('after:run', async (summary) => {
        log.info(f('Exiting ..'));
        reportToConsole(summary);
      });

      return config;
    }
  }
});
