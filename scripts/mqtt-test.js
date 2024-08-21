/* eslint-disable no-console */
/* eslint-disable no-unused-vars */

import * as mqtt from 'mqtt';

const brokerUrl = 'mqtt://<ip>';
const options = {
  clientId: 'node',
  username: 'node',
  password: ''
};

const client = mqtt.connect(brokerUrl, options);
const topic = '#';
let counter = 0;

function subscribeTo() {
  client.subscribe(topic, {}, function (err) {
    console.log('Subscribed to topic: ' + topic);
    if (err) {
      console.error(`Error subscribing to ${topic}: ${err}`);
    }
  });
}

function publishMsg(number) {
  if (number > 10) {
    client.end();
    return;
  }

  let message = {
    msg: 'message from node program',
    value: 11
  };

  client.publish(topic, JSON.stringify(message), {}, function (err) {
    if (err) {
      console.error(`Error publishing to ${topic}: ${err}`);
    }
  });

  console.log(`Published number ${number}`);
  setTimeout(() => publishMsg(number + 1), 3000);
}

client.on('connect', function () {
  console.log('Connected to MQTT Broker');
  subscribeTo();
  // publishMsg(1);
});

client.on('message', (t, payload) => {
  counter += 1;
  console.log(`Received Message [${counter}]: ${t}\n${payload.toString()}`);
});

client.on('error', function (error) {
  console.error(`Error: ${error}`);
});
