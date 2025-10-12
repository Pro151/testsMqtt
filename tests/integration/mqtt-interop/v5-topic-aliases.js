import * as chai from 'chai';
import { createMqttClient, waitForConnection } from './helpers.js';

const expect = chai.expect;

export default function () {
  it('Should use topic alias correctly #C0000018', async function () {
    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        properties: {
          topicAliasMaximum: 10
        }
      }
    );
    await waitForConnection(client);

    const topic = `test/alias/${Date.now()}`;
    await client.publish(topic, 'alias test', {
      qos: 1,
      properties: {
        topicAlias: 1
      }
    });

    expect(client.connected).to.equal(true);
    await client.end();
  });

  it('Should reuse topic alias #C0000019', async function () {
    const client = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5,
        properties: {
          topicAliasMaximum: 10
        }
      }
    );
    await waitForConnection(client);

    const topic = `test/reuse_alias/${Date.now()}`;

    await client.publish(topic, 'first message', {
      qos: 1,
      properties: {
        topicAlias: 2
      }
    });

    await client.publish('', 'second message', {
      qos: 1,
      properties: {
        topicAlias: 2
      }
    });

    expect(client.connected).to.equal(true);
    await client.end();
  });
}
