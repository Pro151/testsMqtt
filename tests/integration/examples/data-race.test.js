/* eslint-disable no-console */
/* eslint-disable no-unused-vars */

import tc, { Wait } from 'testcontainers';
import * as fs from 'fs';
const { GenericContainer } = tc;

import * as chai from 'chai';
const expect = chai.expect;
const errors = ['WARNING: DATA RACE', 'panic', 'runtime error'];

let writer;
let container;
let detected;
let summary = {
  times: 0,
  tests: []
};

function halt(s) {
  return new Promise((resolve) => {
    setTimeout(resolve, s * 1000);
  });
}

describe('@example - Data races - Test collection', () => {
  it('test 1', async () => {
    await halt(2);
  });

  it('test 2', async () => {
    await halt(5);
  });

  it('test 3', async () => {
    await halt(8);
  });

  before(async () => {
    writer = fs.createWriteStream('./mocha-dr.log');
    container = await new GenericContainer('nginx:latest')
      .withName('nginx-testcontainer')
      .withWaitStrategy(
        Wait.forLogMessage('Configuration complete; ready for start up')
      )
      .withLogConsumer((stream) =>
        stream.on('data', (line) => {
          writer.write(line);
          if (errors.some((err) => line.includes(err)) === true) {
            detected++;
            summary.times++;
          }
        })
      )
      .withExposedPorts(3000)
      .start();
  });

  beforeEach(function () {
    detected = 0;
  });

  afterEach(function () {
    if (detected > 0) {
      summary.tests.push(this.currentTest.title);
    }
  });

  after(async () => {
    await container.stop();
    await writer.close();
    if (summary.times > 0) {
      throw new Error(
        `Critical errors detected and identified '${
          summary.times
        }' times during the execution of following tests:\n
        ${summary.tests.join(', ')}.
        `
      );
    }
  });
});
