import * as chai from 'chai';
import { createMqttClient, waitForConnection } from './helpers.js';

const expect = chai.expect;

export default function () {
  it('Should accept zero-length client ID with clean start #C0000041', async function () {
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
    expect(client.connected).to.equal(true);
    await client.end();
  });
}
