// Copyright (c) Litmus Automation Inc.

import * as dotenv from 'dotenv';

import { defineConfig } from 'cypress';
import createBundler from '@bahmutov/cypress-esbuild-preprocessor';
import { addCucumberPreprocessorPlugin } from '@badeball/cypress-cucumber-preprocessor';
import { createEsbuildPlugin } from '@badeball/cypress-cucumber-preprocessor/esbuild';
import onFix from 'cypress-on-fix';

import log, { formatter as f } from './lib/log.js';
import { reportAndSave } from './lib/console.info.js';

//#region Tasks
import { consume, retrieve } from './cypress/tasks/kafka.js';
import { changeInitialPassword } from './src/integration/handlers/keycloak.js';
//#endregion

dotenv.config();

async function setupNodeEvents(cypressOn, config) {
  const on = onFix(cypressOn);
  await addCucumberPreprocessorPlugin(on, config);

  on(
    'file:preprocessor',
    createBundler({
      plugins: [createEsbuildPlugin(config)]
    })
  );

  on('before:run', async () => {
    log.info(f('Preparing ..'));
    return changeInitialPassword(process.env.TEST_URL).catch((err) => {
      throw new Error(err);
    });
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
    reportAndSave(summary);
  });

  return config;
}

export default defineConfig({
  /* reporter: 'cypress-multi-reporters',
  reporterOptions: {
    reporterEnabled: 'spec, mocha-junit-reporter',
    mochaJunitReporterReporterOptions: {
      mochaFile: 'reports/junit/cy.results-[hash].xml'
    }
  }, */
  e2e: {
    baseUrl: process.env.TEST_URL,
    specPattern: 'cypress/tests/**/*.feature',
    supportFile: 'cypress/support/e2e.js',
    fixturesFolder: 'assets',
    video: false,
    viewportWidth: 1440,
    viewportHeight: 900,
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
    setupNodeEvents
  }
});
