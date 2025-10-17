import * as chai from 'chai';
import {
  createMqttClient,
  waitForConnection,
  waitForMessage
} from './helpers.js';

const expect = chai.expect;

export default function () {
  it('Should handle valid UTF-8 in topics #C0000042', async function () {
    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 4
      }
    );
    await waitForConnection(client);

    const topic = `test/utf8/valid/${Date.now()}/测试`;
    await client.subscribe(topic, { qos: 1 });

    const messagePromise = waitForMessage(client, topic);
    await client.publish(topic, 'utf8 test', { qos: 1 });

    const received = await messagePromise;
    expect(received).to.equal('utf8 test');

    await client.end();
  });

  it('Should handle valid UTF-8 in payload #C0000043', async function () {
    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 4
      }
    );
    await waitForConnection(client);

    const topic = `test/utf8/payload/${Date.now()}`;
    await client.subscribe(topic, { qos: 1 });

    const utf8Payload = 'Hello 世界 🌍';
    const messagePromise = waitForMessage(client, topic);
    await client.publish(topic, utf8Payload, { qos: 1 });

    const received = await messagePromise;
    expect(received).to.equal(utf8Payload);

    await client.end();
  });
}
