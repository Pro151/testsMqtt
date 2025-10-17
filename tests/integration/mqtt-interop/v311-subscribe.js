import * as chai from 'chai';
import {
  createMqttClient,
  waitForConnection,
  waitForMessage,
  sleep
} from './helpers.js';

const expect = chai.expect;

export default function () {
  it('Should successfully subscribe to topic #C0000029', async function () {
    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 4
      }
    );
    await waitForConnection(client);

    const granted = await new Promise((resolve, reject) => {
      client.subscribe('test/subscribe', { qos: 1 }, (err, granted) => {
        if (err) {
          reject(err);
        } else {
          resolve(granted);
        }
      });
    });
    expect(granted).to.be.an('array');
    expect(granted[0].qos).to.be.oneOf([0, 1, 2]);

    await client.end();
  });

  it('Should unsubscribe from topic #C0000030', async function () {
    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 4
      }
    );
    await waitForConnection(client);

    const topic = `test/unsub/${Date.now()}`;
    await client.subscribe(topic, { qos: 1 });
    await client.unsubscribe(topic);

    let receivedMessage = false;
    client.on('message', (t) => {
      if (t === topic) {
        receivedMessage = true;
      }
    });

    await client.publish(topic, 'should not receive', { qos: 1 });
    await sleep(1000);

    expect(receivedMessage).to.equal(false);
    await client.end();
  });

  it('Should handle overlapping subscriptions #C0000031', async function () {
    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 4
      }
    );
    await waitForConnection(client);

    const baseTopic = `test/overlap/${Date.now()}`;
    await client.subscribe(`${baseTopic}/#`, { qos: 1 });
    await client.subscribe(`${baseTopic}/+/data`, { qos: 1 });

    await sleep(200);

    const messagePromise = waitForMessage(client, `${baseTopic}/sensor/data`);
    await client.publish(`${baseTopic}/sensor/data`, 'test', { qos: 1 });

    const received = await messagePromise;
    expect(received).to.equal('test');

    await client.end();
  });
}
