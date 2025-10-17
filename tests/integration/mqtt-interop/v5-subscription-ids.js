import * as chai from 'chai';
import { createMqttClient, waitForConnection } from './helpers.js';

const expect = chai.expect;

export default function () {
  it('Should track subscription identifiers #C0000020', async function () {
    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5
      }
    );
    await waitForConnection(client);

    const topic = `test/subid/${Date.now()}`;
    let receivedSubId = null;

    await client.subscribe(topic, {
      qos: 1,
      properties: {
        subscriptionIdentifier: 42
      }
    });

    client.on('message', (t, message, packet) => {
      if (t === topic) {
        receivedSubId = packet.properties?.subscriptionIdentifier;
      }
    });

    await client.publish(topic, 'subid test', { qos: 1 });

    await new Promise((resolve) => setTimeout(resolve, 1000));
    expect(receivedSubId).to.equal(42);
    await client.end();
  });
}
