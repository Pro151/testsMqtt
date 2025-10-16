import * as chai from 'chai';
import { createMqttClient, waitForConnection } from './helpers.js';

const expect = chai.expect;

export default function () {
  it.skip('Should assign client ID when connecting with empty ID #C0000052', async function () {
    this.timeout(10000);

    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: '',
        clean: true
      }
    );

    await waitForConnection(client);

    expect(client.options.clientId).to.not.be.empty;
    expect(client.options.clientId).to.be.a('string');
    expect(client.options.clientId.length).to.be.greaterThan(0);

    await client.end();
  });
}
