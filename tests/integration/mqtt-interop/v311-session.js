import * as chai from 'chai';
import { createMqttClient, waitForConnection, sleep } from './helpers.js';

const expect = chai.expect;

export default function () {
  it('Should handle clean session #C0000006', async function () {
    const clientId = `clean_${Date.now()}`;
    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 4,
        clientId: clientId,
        clean: true
      }
    );
    await waitForConnection(client);
    expect(client.connected).to.equal(true);
    await client.end();
  });

  it('Should restore persistent session #C0000007', async function () {
    const clientId = `persistent_${Date.now()}`;
    const topic = `test/persistent/${Date.now()}`;

    const client1 = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 4,
        clientId: clientId,
        clean: false
      }
    );
    await waitForConnection(client1);
    await client1.subscribe(topic, { qos: 1 });
    await client1.end(false);

    await sleep(1000);

    const client2 = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 4,
        clientId: clientId,
        clean: false
      }
    );
    await waitForConnection(client2);
    expect(client2.connected).to.equal(true);
    await client2.end();
  });
}
