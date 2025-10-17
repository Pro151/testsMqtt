import * as chai from 'chai';
import { createMqttClient, waitForConnection, sleep } from './helpers.js';

const expect = chai.expect;

export default function () {
  it('Should distribute messages across shared subscribers #C0000039', async function () {
    this.timeout(15000);
    const topic = `test/shared/${Date.now()}`;
    const sharedTopic = `$share/group1/${topic}`;

    const subscriber1 = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: `sub1_${Date.now()}`
      }
    );
    await waitForConnection(subscriber1);
    await subscriber1.subscribe(sharedTopic, { qos: 1 });

    const subscriber2 = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: `sub2_${Date.now()}`
      }
    );
    await waitForConnection(subscriber2);
    await subscriber2.subscribe(sharedTopic, { qos: 1 });

    let count1 = 0;
    let count2 = 0;
    subscriber1.on('message', () => {
      count1++;
    });
    subscriber2.on('message', () => {
      count2++;
    });

    const publisher = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5
      }
    );
    await waitForConnection(publisher);

    for (let i = 0; i < 10; i++) {
      await publisher.publish(topic, `msg${i}`, { qos: 1 });
    }

    await sleep(3000);

    const totalReceived = count1 + count2;
    expect(totalReceived).to.equal(
      10,
      'Total messages should equal published count'
    );
    expect(count1).to.be.greaterThan(
      0,
      'Subscriber 1 should receive some messages'
    );
    expect(count2).to.be.greaterThan(
      0,
      'Subscriber 2 should receive some messages'
    );

    await publisher.end();
    await subscriber1.end();
    await subscriber2.end();
  });
}
