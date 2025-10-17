import * as chai from 'chai';
import {
  createMqttClient,
  waitForConnection,
  waitForMessage
} from './helpers.js';

const expect = chai.expect;

export default function () {
  it.skip('Should handle payload format indicator #C0000035', async function () {
    this.timeout(10000);
    const topic = `test/payload/format/${Date.now()}`;

    const subscriber = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5
      }
    );
    await waitForConnection(subscriber);
    await subscriber.subscribe(topic, { qos: 1 });

    const publisher = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5
      }
    );
    await waitForConnection(publisher);

    const messagePromise = waitForMessage(subscriber, topic);
    await publisher.publish(topic, 'UTF-8 String', {
      qos: 1,
      properties: { payloadFormatIndicator: 1 }
    });

    const received = await messagePromise;
    expect(received).to.equal('UTF-8 String');

    await publisher.end();
    await subscriber.end();
  });
}
