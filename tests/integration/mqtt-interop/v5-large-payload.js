import * as chai from 'chai';
import { createMqttClient, waitForConnection, sleep } from './helpers.js';

const expect = chai.expect;

export default function () {
  it('Should handle large payloads (64KB) #C0000057', async function () {
    this.timeout(15000);
    const topic = `test/large/payload/${Date.now()}`;
    const payloadSize = 64 * 1024; // 64KB

    const publisher = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5
      }
    );
    const subscriber = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: `large_payload_${Date.now()}`
      }
    );

    await waitForConnection(publisher);
    await waitForConnection(subscriber);

    await subscriber.subscribe(topic, { qos: 1 });

    let receivedPayloadSize = 0;
    let messageReceived = false;
    subscriber.on('message', (t, message) => {
      if (t === topic) {
        receivedPayloadSize = message.length;
        messageReceived = true;
      }
    });

    const largePayload = Buffer.alloc(payloadSize, 'A');
    await publisher.publish(topic, largePayload, { qos: 1 });

    await sleep(3000);

    expect(messageReceived).to.equal(true, 'Should receive large message');
    expect(receivedPayloadSize).to.equal(
      payloadSize,
      `Should receive complete ${payloadSize} byte payload`
    );

    await publisher.end();
    await subscriber.end();
  });

  /*it('Should handle large payloads (256KB) #C0000058', async function () {
    this.timeout(25000);
    const topic = `test/large/payload2/${Date.now()}`;
    const payloadSize = 256 * 1024; // 256KB

    const publisher = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5
      }
    );
    const subscriber = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: `large_payload2_${Date.now()}`
      }
    );

    await waitForConnection(publisher);
    await waitForConnection(subscriber);

    await subscriber.subscribe(topic, { qos: 1 });

    let receivedPayloadSize = 0;
    let messageReceived = false;
    subscriber.on('message', (t, message) => {
      if (t === topic) {
        receivedPayloadSize = message.length;
        messageReceived = true;
      }
    });

    const largePayload = Buffer.alloc(payloadSize, 'B');
    await publisher.publish(topic, largePayload, { qos: 1 });

    await sleep(3000);

    expect(messageReceived).to.equal(true, 'Should receive large message');
    expect(receivedPayloadSize).to.equal(
      payloadSize,
      `Should receive complete ${payloadSize} byte payload`
    );

    await publisher.end();
    await subscriber.end();
  });*/

  it('Should handle binary payloads #C0000059', async function () {
    this.timeout(15000);
    const topic = `test/binary/payload/${Date.now()}`;

    const publisher = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5
      }
    );
    const subscriber = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: `binary_payload_${Date.now()}`
      }
    );

    await waitForConnection(publisher);
    await waitForConnection(subscriber);

    await subscriber.subscribe(topic, { qos: 1 });

    let receivedBuffer = null;
    subscriber.on('message', (t, message) => {
      if (t === topic) {
        receivedBuffer = message;
      }
    });

    const binaryData = Buffer.from([0x00, 0xff, 0x01, 0xfe, 0x02, 0xfd]);
    await publisher.publish(topic, binaryData, { qos: 1 });

    await sleep(2000);

    expect(receivedBuffer).to.not.be.null;
    expect(Buffer.compare(receivedBuffer, binaryData)).to.equal(
      0,
      'Binary data should be preserved exactly'
    );

    await publisher.end();
    await subscriber.end();
  });
}
