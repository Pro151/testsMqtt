// Copyright (c) Litmus Automation Inc.

'use strict';

import log, { formatter as f } from './log.js';

export function reportToConsole(info) {
  log.info(f('Test summary:'));
  log.info('-'.repeat(35));
  log.info('\xa0 Test url: ' + info.config['baseUrl']);
  log.info('\xa0 Browser: ' + info.browserName);
  log.info('\xa0 Total: ' + info.totalTests.toString());
  log.info('\xa0 Passed: ' + info.totalPassed.toString());
  log.info(
    '\xa0 Skipped: ' + (info.totalPending + info.totalSkipped).toString()
  );
  log.info('\xa0 Failed: ' + info.totalFailed);
  log.info('-'.repeat(35));
}
