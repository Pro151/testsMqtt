import * as chai from 'chai';
import { createMqttClient, waitForConnection, sleep } from './helpers.js';

const expect = chai.expect;

export default function () {
  it.skip('Should respect will delay interval #C0000033', async function () {
    this.timeout(15000);
    const willTopic = `test/will/delay/${Date.now()}`;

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
    await subscriber.subscribe(willTopic, { qos: 1 });

    let messageReceived = false;
    subscriber.on('message', (topic) => {
      if (topic === willTopic) {
        messageReceived = true;
      }
    });

    const willClient = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: `will_${Date.now()}`,
        will: {
          topic: willTopic,
          payload: 'delayed will',
          qos: 1,
          properties: { willDelayInterval: 3 }
        }
      }
    );
    await waitForConnection(willClient);

    willClient.stream.destroy();

    await sleep(1000);
    expect(messageReceived).to.equal(false);

    await sleep(3000);
    expect(messageReceived).to.equal(true);

    await subscriber.end();
  });
}
