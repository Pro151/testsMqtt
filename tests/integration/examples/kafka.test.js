/* eslint-disable no-unused-vars */
import tk from '@testcontainers/kafka';
import k from 'kafkajs';
import * as chai from 'chai';

const { KafkaContainer } = tk;
const { Kafka, logLevel } = k;
const { expect } = chai;

const kafkaMsgs = [];
const sleep = (s) => new Promise((resolve) => setTimeout(resolve, s * 1000));

describe('@example - Kafka', () => {
  let kafkaContainer;
  let kafkaClient;
  let consumer;
  let producer;
  const groupId = 'kafkajs-group';

  // Start Kafka container and set up topics before running tests
  before(async () => {
    kafkaContainer = await new KafkaContainer().withExposedPorts(9093).start();
    kafkaClient = new Kafka({
      brokers: [
        `${kafkaContainer.getHost()}:${kafkaContainer.getMappedPort(9093)}`
      ],
      connectionTimeout: 300000,
      logLevel: logLevel.NOTHING
    });
    const admin = kafkaClient.admin();
    await admin.connect();
    await admin.createTopics({
      topics: [{ topic: 'test-topic' }]
    });
    await admin.disconnect();

    consumer = kafkaClient.consumer({
      groupId: groupId
    });
    producer = kafkaClient.producer();

    await consumer.connect();
    await consumer.subscribe({
      topic: 'test-topic',
      fromBeginning: true
    });

    return sleep(10); // Wait for Kafka to be ready
  });

  // Produce messages to Kafka
  it('Produce', async () => {
    await producer.connect();

    const sent = await producer.send({
      topic: 'test-topic',
      messages: [{ value: 'Hello KafkaJS user!' }]
    });

    expect(sent[0].topicName).to.equal('test-topic');
    await producer.disconnect();
  });

  // Consume messages from Kafka
  it('Consume', async () => {
    await producer.connect();

    // Send messages to the topic
    for (const item of [1, 2, 3]) {
      await producer.send({
        topic: 'test-topic',
        messages: [{ value: `Hello KafkaJS user! - Message ${item}` }]
      });
    }

    // Subscribe to the topic and consume messages
    await consumer.run({
      eachMessage: async ({ message }) => {
        kafkaMsgs.push(message.value.toString());
      }
    });

    await sleep(10); // Wait for messages to be consumed

    expect(kafkaMsgs).to.contain('Hello KafkaJS user! - Message 3');
    await producer.disconnect();
    await consumer.disconnect();
  });

  // Stop Kafka container after tests
  after(async () => {
    await kafkaContainer.stop();
  });
});
