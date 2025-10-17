import * as chai from 'chai';
import { createMqttClient, sleep } from './helpers.js';

const expect = chai.expect;

export default function () {
  it('Should handle invalid credentials #C0000025', async function () {
    this.timeout(10000);
    let errorOccurred = false;

    const client = createMqttClient(
      this.mqttUrl,
      'invalid_user',
      'invalid_pass',
      {
        protocolVersion: 4
      }
    );

    client.on('error', () => {
      errorOccurred = true;
    });

    await sleep(3000);
    expect(errorOccurred).to.equal(true);

    client.end(true);
  });

  it('Should handle connection timeout #C0000026', async function () {
    this.timeout(10000);
    let errorOccurred = false;

    const client = createMqttClient(
      'mqtt://invalid-host:1883',
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 4,
        connectTimeout: 2000
      }
    );

    client.on('error', () => {
      errorOccurred = true;
    });

    client.on('offline', () => {
      errorOccurred = true;
    });

    await sleep(3000);
    expect(errorOccurred).to.equal(true);

    client.end(true);
  });
}
