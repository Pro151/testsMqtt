/* eslint-disable no-console */
/* eslint-disable no-unused-vars */
const args = process.argv.slice(2);

import k from 'kafkajs';
import ZstdCodec from '@kafkajs/zstd';
import { updateStack, getStack } from '../src/pages/construct/helper.js';
import * as dotenv from 'dotenv';
dotenv.config();

const { Kafka, CompressionTypes, CompressionCodecs } = k;
CompressionCodecs[CompressionTypes.ZSTD] = ZstdCodec({}, {});

const client = 'kafkajs-win';
const group = 'kafkajs-group';
const kafka = new Kafka({
  clientId: client,
  brokers: [process.env.KAFKA_URL],
  ssl: true,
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

export async function produce() {
  const producer = kafka.producer();
  await producer.connect();

  let res = await producer.send({
    topic: process.env.KAFKA_TOPIC,
    messages: [
      {
        value: '{"msg":"kafkaConnector","value":1}'
      }
    ]
  });

  console.log(`Message sent:`, res);
  await producer.disconnect();
  return 'success';
}

export async function consume() {
  await consumer.connect();
  await consumer.subscribe({
    topic: process.env.KAFKA_TOPIC,
    fromBeginning: true
  });

  await consumer.run({
    eachMessage: async ({ topic, partition, message }) => {
      updateStack(message.value.toString(), 'kafka');
      console.log('Message received: ' + message.value.toString());
    }
  });

  return 'success';
}

export async function retrieve() {
  await consumer.disconnect();
  return getStack('kafka');
}

if (args[0] === '--projectRoot') {
  // pass
} else {
  try {
    if (args.length !== 1) {
      throw new Error(
        "Please provide exactly 1 argument: 'consume' or 'produce'"
      );
    }

    const action = args[0];
    if (action.toLowerCase() === 'produce') {
      produce().catch((err) => console.error(err));
    } else if (action.toLowerCase() === 'consume') {
      consume().catch((err) => console.error(err));
    } else {
      throw new Error("Only 'produce' and 'consume' options are allowed.");
    }
  } catch (error) {
    console.error(error);
  }
}
