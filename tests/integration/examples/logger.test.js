import tc, { Wait } from 'testcontainers';
const { GenericContainer } = tc;

import * as chai from 'chai';
const expect = chai.expect;
let container;
let lines = [];

function halt(s) {
  return new Promise((resolve) => {
    setTimeout(resolve, s * 1000);
  });
}

xdescribe('@example - Data races logger', () => {
  before(async () => {
    container = await new GenericContainer('nginx:latest')
      .withName('nginx-testcontainer')
      .withWaitStrategy(
        Wait.forLogMessage('Configuration complete; ready for start up')
      )
      .withLogConsumer((stream) =>
        stream.on('data', (line) => lines.push(line))
      )
      .withExposedPorts(3000)
      .start();
  });

  it('Detect data race', async () => {
    await halt(30);
    expect(lines.join()).to.include('start worker processes');
  });

  after(async () => {
    await container.stop();
  });
});
