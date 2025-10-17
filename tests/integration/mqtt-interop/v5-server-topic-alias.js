import * as chai from 'chai';
import { createMqttClient, waitForConnection, sleep } from './helpers.js';

const expect = chai.expect;

export default function () {
  it('Should handle server-assigned topic aliases #C0000044', async function () {
    this.timeout(10000);
    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        properties: { topicAliasMaximum: 10 }
      }
    );
    await waitForConnection(client);

    const topic = `test/server/alias/${Date.now()}`;

    await client.subscribe(topic, { qos: 1 });

    client.on('message', () => {});

    await client.publish(topic, 'test', { qos: 1 });

    await sleep(1000);
    expect(client.connected).to.equal(true);

    await client.end();
  });
}
