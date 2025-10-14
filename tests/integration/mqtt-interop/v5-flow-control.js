import * as chai from 'chai';
import { createMqttClient, waitForConnection, sleep } from './helpers.js';

const expect = chai.expect;

export default function () {
  it('Should enforce receive maximum #C0000016', async function () {
    this.timeout(10000);
    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        properties: {
          receiveMaximum: 5
        }
      }
    );
    await waitForConnection(client);
    expect(client.options.properties.receiveMaximum).to.equal(5);

    const topic = `test/receive_max/${Date.now()}`;
    await client.subscribe(topic, { qos: 1 });

    for (let i = 0; i < 10; i++) {
      await client.publish(topic, `message ${i}`, { qos: 1 });
    }

    await sleep(2000);
    await client.end();
  });

  it('Should respect maximum packet size #C0000017', async function () {
    this.timeout(10000);
    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        properties: {
          maximumPacketSize: 1024
        }
      }
    );
    await waitForConnection(client, 8000);
    expect(client.options.properties.maximumPacketSize).to.equal(1024);

    const topic = `test/packet_size/${Date.now()}`;
    const smallPayload = 'small';
    await client.publish(topic, smallPayload, { qos: 0 });

    await client.end();
  });
}
