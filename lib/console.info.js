// Copyright (c) Litmus Automation Inc.
'use strict';

import log, { formatter as f } from './log.js';
import * as fs from 'fs';
import _ from 'underscore';

export function reportAndSave(info) {
  const tests = _.map(info.runs, (f) => {
    return f.tests;
  }).flatMap((arr) => arr);

  const failures = _.chain(tests)
    .filter((t) => t.state === 'failed')
    .map((ft) => ({
      title: ft.title[1],
      fullTitle: `${ft.title[0]} | ${ft.title[1]}`
    }))
    .value();

  const report = {
    stats: {
      browser: info.browserName,
      url: info.config['baseUrl'],
      suites: info['runs'].length,
      tests: info.totalTests,
      passes: info.totalPassed,
      pending: info.totalPending + info.totalSkipped,
      failures: info.totalFailed,
      runs: info.runs
    },
    failures: failures
  };

  log.info(f('Test summary:'));
  log.info('-'.repeat(35));
  log.info('\xa0 Test url: ' + report.stats.url);
  log.info('\xa0 Browser: ' + report.stats.browser);
  log.info('\xa0 Total: ' + report.stats.tests);
  log.info('\xa0 Passed: ' + report.stats.passes);
  log.info('\xa0 Pending: ' + report.stats.pending);
  log.info('\xa0 Failed: ' + report.stats.failures);
  log.info('-'.repeat(35));

  return fs.writeFileSync('reports/cy.custom.json', JSON.stringify(report));
}
