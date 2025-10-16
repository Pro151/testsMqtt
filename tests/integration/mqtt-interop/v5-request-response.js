import * as chai from 'chai';
import { createMqttClient, waitForConnection, sleep } from './helpers.js';

const expect = chai.expect;

export default function () {
  it.skip('Should handle request/response pattern #C0000038', async function () {
    this.timeout(10000);
    const requestTopic = `test/request/${Date.now()}`;
    const responseTopic = `test/response/${Date.now()}`;

    const responder = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5
      }
    );
    await waitForConnection(responder);
    await responder.subscribe(requestTopic, { qos: 1 });

    responder.on('message', async (topic, message, packet) => {
      if (topic === requestTopic && packet.properties?.responseTopic) {
        await responder.publish(packet.properties.responseTopic, 'response', {
          qos: 1,
          properties: { correlationData: packet.properties.correlationData }
        });
      }
    });

    const requester = createMqttClient(
      this.mqttUrl,
      this.clientUsername,
      this.clientPassword,
      {
        protocolVersion: 5
      }
    );
    await waitForConnection(requester);
    await requester.subscribe(responseTopic, { qos: 1 });

    let receivedResponse = false;
    let receivedCorrelationData = null;
    requester.on('message', (topic, message, packet) => {
      if (topic === responseTopic) {
        receivedResponse = true;
        receivedCorrelationData = packet.properties?.correlationData;
      }
    });

    const correlationData = Buffer.from('request-123');
    await requester.publish(requestTopic, 'request', {
      qos: 1,
      properties: {
        responseTopic: responseTopic,
        correlationData: correlationData
      }
    });

    await sleep(2000);

    expect(receivedResponse).to.equal(true, 'Should receive response');
    expect(receivedCorrelationData?.toString()).to.equal(
      'request-123',
      'Should preserve correlationData'
    );

    await requester.end();
    await responder.end();
  });
}
