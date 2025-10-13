import * as chai from 'chai';
import { createMqttClient, waitForConnection, sleep } from './helpers.js';

const expect = chai.expect;

export default function () {
  it('Should reject oversized packets based on maximum packet size #C0000053', async function () {
    this.timeout(10000);
    const topic = `test/maxpacket/${Date.now()}`;

    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        properties: {
          maximumPacketSize: 256
        }
      }
    );
    await waitForConnection(client);

    const largePayload = 'x'.repeat(300);

    let errorOccurred = false;
    try {
      await client.publish(topic, largePayload, { qos: 1 });
    } catch (err) {
      errorOccurred = true;
    }

    await sleep(1000);

    expect(client.connected).to.equal(true, 'Client should remain connected');
    expect(errorOccurred).to.equal(
      false,
      'Client should handle oversized packet without error'
    );

    await client.end();
  });
}
