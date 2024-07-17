// Copyright (c) Litmus Automation Inc.

'use strict';

import log from 'loglevel';

log.setDefaultLevel(process.env.LOG_LEVEL || 'INFO');
export default log;

export function formatter(msg) {
  let path = new Error().stack.split('at ')[2].trim().split('/');
  let caller = path.pop().split(':')[0];
  return `${new Date().toLocaleString()} - ${caller} - ${msg}`;
}
