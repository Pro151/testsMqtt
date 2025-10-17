import * as chai from 'chai';
import { createMqttClient, waitForConnection, sleep } from './helpers.js';

const expect = chai.expect;

export default function () {
  it('Should preserve content type property #C0000048', async function () {
    this.timeout(10000);
    const topic = `test/contenttype/${Date.now()}`;

    const subscriber = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: `sub_${Date.now()}`
      }
    );
    await waitForConnection(subscriber);
    await subscriber.subscribe(topic, { qos: 1 });

    let receivedContentType = null;
    subscriber.on('message', (t, message, packet) => {
      if (t === topic) {
        receivedContentType = packet.properties?.contentType;
      }
    });

    const publisher = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: `pub_${Date.now()}`
      }
    );
    await waitForConnection(publisher);

    await publisher.publish(topic, JSON.stringify({ data: 'test' }), {
      qos: 1,
      properties: {
        contentType: 'application/json'
      }
    });

    await sleep(2000);
    expect(receivedContentType).to.equal(
      'application/json',
      'Content type should be preserved'
    );

    await publisher.end();
    await subscriber.end();
  });
}
