/* eslint-disable no-unused-vars */

import mqtt from 'mqtt';
import { updateStack } from '../../../../src/pages/construct/helper.js';

export function publishToMQTT(url, options, topic, msg) {
  const client = mqtt.connect(url, options);
  msg = JSON.stringify(msg);
  client.on('connect', function () {
    client.publish(topic, msg);
    updateStack(msg, 'publish');
    client.end();
  });
  return 'success';
}

export function subscribeToMQTT(url, options, topic, msg) {
  const client = mqtt.connect(url, options);
  msg = JSON.stringify(msg);
  client.on('connect', function () {
    client.subscribe(topic);
    client.publish(topic, msg);
  });

  client.on('message', (t, payload) => {
    updateStack(payload.toString(), 'subscribe');
    client.end();
  });
  return 'success';
}
