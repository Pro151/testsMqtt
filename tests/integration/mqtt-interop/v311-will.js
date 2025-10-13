import * as chai from 'chai';
import {
  createMqttClient,
  waitForConnection,
  waitForMessage,
  sleep
} from './helpers.js';

const expect = chai.expect;

export default function () {
  it('Should deliver will message on unexpected disconnect #C0000023', async function () {
    this.timeout(10000);
    const willTopic = `test/will/${Date.now()}`;

    const subscriber = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 4,
        clientId: `sub_${Date.now()}`
      }
    );
    await waitForConnection(subscriber);
    await subscriber.subscribe(willTopic, { qos: 1 });

    const willClient = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 4,
        clientId: `will_${Date.now()}`,
        will: {
          topic: willTopic,
          payload: 'client died',
          qos: 1,
          retain: false
        }
      }
    );
    await waitForConnection(willClient);

    const messagePromise = waitForMessage(subscriber, willTopic);

    willClient.stream.destroy();

    const received = await messagePromise;
    expect(received).to.equal('client died');

    await subscriber.end();
  });

  it('Should not deliver will message on clean disconnect #C0000024', async function () {
    this.timeout(10000);
    const willTopic = `test/will/clean/${Date.now()}`;

    const subscriber = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 4,
        clientId: `sub_${Date.now()}`
      }
    );
    await waitForConnection(subscriber);
    await subscriber.subscribe(willTopic, { qos: 1 });

    let receivedMessage = false;
    subscriber.on('message', (topic) => {
      if (topic === willTopic) {
        receivedMessage = true;
      }
    });

    const willClient = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 4,
        clientId: `will_${Date.now()}`,
        will: {
          topic: willTopic,
          payload: 'should not be sent',
          qos: 1,
          retain: false
        }
      }
    );
    await waitForConnection(willClient);

    await willClient.end();

    await sleep(2000);
    expect(receivedMessage).to.equal(false);

    await subscriber.end();
  });
}
