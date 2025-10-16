import * as chai from 'chai';
import { createMqttClient, waitForConnection, sleep } from './helpers.js';

const expect = chai.expect;

export default function () {
  it.skip('Should queue messages while client is offline #C0000040', async function () {
    this.timeout(15000);
    const topic = `test/offline/${Date.now()}`;
    const clientId = `offline_${Date.now()}`;

    const client1 = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: clientId,
        clean: false
      }
    );
    await waitForConnection(client1);
    await client1.subscribe(topic, { qos: 1 });
    await client1.end(false);

    await sleep(1000);

    const publisher = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5
      }
    );
    await waitForConnection(publisher);

    for (let i = 0; i < 5; i++) {
      await publisher.publish(topic, `offline message ${i}`, { qos: 1 });
    }
    await publisher.end();

    await sleep(1000);

    const client2 = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: clientId,
        clean: false
      }
    );
    await waitForConnection(client2);

    let messageCount = 0;
    client2.on('message', () => {
      messageCount++;
    });

    await sleep(3000);
    expect(messageCount).to.equal(5);

    await client2.end();
  });
}
