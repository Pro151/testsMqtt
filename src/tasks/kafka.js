/* eslint-disable no-console */
/* eslint-disable no-unused-vars */

import k from 'kafkajs';
import ZstdCodec from '@kafkajs/zstd';
import { updateStack, getStack } from '../pages/construct/helper.js';
import log, { formatter as f } from '../lib/log.js';

import * as dotenv from 'dotenv';
dotenv.config();

const { Kafka, CompressionTypes, CompressionCodecs, logLevel } = k;
CompressionCodecs[CompressionTypes.ZSTD] = ZstdCodec({}, {});
const client = 'cypress-kafka-test';
const group = 'kafkajs-group';
const kafka = new Kafka({
  clientId: client,
  brokers: [process.env.KAFKA_URL],
  ssl: true,
  connectionTimeout: 30000,
  logLevel: logLevel.NOTHING,
  sasl: {
    mechanism: 'plain',
    username: process.env.KAFKA_USERNAME,
    password: process.env.KAFKA_PASSWORD
  }
});

const consumer = kafka.consumer({
  groupId: group,
  compression: 'zstd'
});

export async function consume() {
  await consumer.connect();
  log.info(f('Kafka connected.'));
  await consumer.subscribe({
    topic: process.env.KAFKA_TOPIC,
    fromBeginning: false
  });
  log.info(f('Subscribed.'));

  await consumer.run({
    eachMessage: async ({ topic, partition, message }) => {
      updateStack(message.value.toString(), 'kafka');
      log.info(f('Message received.'));
    }
  });

  return 'success';
}

export async function retrieve() {
  await consumer.disconnect();
  log.info(f('Kafka disconnected.'));
  return getStack('kafka');
}
