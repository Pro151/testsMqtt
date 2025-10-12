import * as chai from 'chai';
import { createMqttClient, waitForConnection, sleep } from './helpers.js';

const expect = chai.expect;

export default function () {
  it('Should connect to broker with MQTT v3.1.1 #C0000001', async function () {
    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 4
      }
    );
    await waitForConnection(client);
    expect(client.connected).to.equal(true);
    await client.end();
  });

  it('Should maintain keep-alive connection #C0000002', async function () {
    this.timeout(10000);
    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 4,
        keepalive: 5
      }
    );
    await waitForConnection(client);
    expect(client.connected).to.equal(true);
    await sleep(6000);
    expect(client.connected).to.equal(true);
    await client.end();
  });
}
