/* eslint-disable no-console */
import * as dotenv from 'dotenv';
dotenv.config();

import { Environment } from '../src/integration/containers/Environment.js';
const env = new Environment();

const nw = await env.init();
const code = await env.runCypressContainer(nw);

process.on('exit', () => {
  if (code !== 0) {
    console.error(`[FAILURE] - Cypress exited with code: ${code}`);
    process.exit(code);
  }
});
