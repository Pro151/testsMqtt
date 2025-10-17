import * as chai from 'chai';
import { createMqttClient, waitForConnection, sleep } from './helpers.js';

const expect = chai.expect;

export default function () {
  it('Should support retain handling option RH=0 (send retained) #C0000049', async function () {
    this.timeout(10000);
    const topic = `test/rh/zero/${Date.now()}`;

    const publisher = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      { protocolVersion: 5 }
    );
    await waitForConnection(publisher);
    await publisher.publish(topic, 'retained-msg', { qos: 1, retain: true });
    await publisher.end();
    await sleep(500);

    const subscriber = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      { protocolVersion: 5 }
    );
    await waitForConnection(subscriber);

    let receivedMessage = false;
    subscriber.on('message', () => {
      receivedMessage = true;
    });

    await subscriber.subscribe(topic, { qos: 1, rh: 0 });
    await sleep(2000);

    expect(receivedMessage).to.equal(
      true,
      'RH=0 should receive retained message'
    );
    await subscriber.end();
  });

  it.skip('Should support retain handling option RH=1 (send if new sub) #C0000050', async function () {
    this.timeout(15000);
    const topic = `test/rh/one/${Date.now()}`;

    const publisher = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      { protocolVersion: 5 }
    );
    await waitForConnection(publisher);
    await publisher.publish(topic, 'retained-msg', { qos: 1, retain: true });
    await publisher.end();
    await sleep(500);

    const subscriber = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      { protocolVersion: 5, clientId: `rh1_${Date.now()}` }
    );
    await waitForConnection(subscriber);

    let firstSubReceived = false;
    subscriber.on('message', () => {
      firstSubReceived = true;
    });

    await subscriber.subscribe(topic, { qos: 1, rh: 1 });
    await sleep(2000);
    expect(firstSubReceived).to.equal(
      true,
      'First subscription with RH=1 should receive retained'
    );

    await subscriber.unsubscribe(topic);
    firstSubReceived = false;
    await sleep(500);
    await subscriber.subscribe(topic, { qos: 1, rh: 1 });
    await sleep(2000);
    expect(firstSubReceived).to.equal(
      false,
      'Resubscription with RH=1 should NOT receive retained'
    );

    await subscriber.end();
  });

  it('Should support retain handling option RH=2 (never send) #C0000051', async function () {
    this.timeout(10000);
    const topic = `test/rh/two/${Date.now()}`;

    const publisher = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      { protocolVersion: 5 }
    );
    await waitForConnection(publisher);
    await publisher.publish(topic, 'retained-msg', { qos: 1, retain: true });
    await publisher.end();
    await sleep(500);

    const subscriber = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      { protocolVersion: 5 }
    );
    await waitForConnection(subscriber);

    let receivedMessage = false;
    subscriber.on('message', () => {
      receivedMessage = true;
    });

    await subscriber.subscribe(topic, { qos: 1, rh: 2 });
    await sleep(2000);

    expect(receivedMessage).to.equal(
      false,
      'RH=2 should NOT receive retained message'
    );
    await subscriber.end();
  });
}
