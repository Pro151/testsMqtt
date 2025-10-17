import * as chai from 'chai';
import { createMqttClient, waitForConnection } from './helpers.js';

const expect = chai.expect;

export default function () {
  it('Should preserve user properties in CONNECT #C0000013', async function () {
    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        properties: {
          userProperties: {
            clientType: 'test',
            version: '1.0'
          }
        }
      }
    );
    await waitForConnection(client);
    expect(client.options.properties.userProperties).to.have.property(
      'clientType'
    );
    expect(client.options.properties.userProperties.clientType).to.equal(
      'test'
    );
    await client.end();
  });

  it('Should preserve user properties in PUBLISH #C0000014', async function () {
    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5
      }
    );
    await waitForConnection(client);

    const topic = `test/userprops/${Date.now()}`;
    let receivedProps = null;

    await client.subscribe(topic, { qos: 1 });

    client.on('message', (t, message, packet) => {
      if (t === topic) {
        receivedProps = packet.properties?.userProperties;
      }
    });

    await client.publish(topic, 'test message', {
      qos: 1,
      properties: {
        userProperties: {
          priority: 'high',
          source: 'test'
        }
      }
    });

    await new Promise((resolve) => setTimeout(resolve, 1000));
    expect(receivedProps).to.not.be.null;
    expect(receivedProps).to.have.property('priority', 'high');
    await client.end();
  });

  it('Should preserve user properties end-to-end #C0000015', async function () {
    const publisher = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: `pub_${Date.now()}`
      }
    );
    const subscriber = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        clientId: `sub_${Date.now()}`
      }
    );

    await waitForConnection(publisher);
    await waitForConnection(subscriber);

    const topic = `test/e2e/${Date.now()}`;
    let receivedProps = null;

    await subscriber.subscribe(topic, { qos: 1 });

    subscriber.on('message', (t, message, packet) => {
      if (t === topic) {
        receivedProps = packet.properties?.userProperties;
      }
    });

    await publisher.publish(topic, 'e2e test', {
      qos: 1,
      properties: {
        userProperties: {
          testId: '12345',
          environment: 'test'
        }
      }
    });

    await new Promise((resolve) => setTimeout(resolve, 1000));
    expect(receivedProps).to.not.be.null;
    expect(receivedProps).to.have.property('testId', '12345');

    await publisher.end();
    await subscriber.end();
  });
}
