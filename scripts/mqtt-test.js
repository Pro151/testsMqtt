/* eslint-disable no-console */
/* eslint-disable no-unused-vars */

const args = process.argv.slice(2);

import * as mqtt from 'mqtt';

function subscribeTo(client, topic) {
  client.subscribe(topic, {}, function (err) {
    console.log('Subscribed to topic: ' + topic);
    if (err) {
      console.error(`Error subscribing to ${topic}: ${err}`);
    }
  });
}

function publishMsg(client, topic, number) {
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

if (args[0] === '--projectRoot') {
  // pass
} else {
  try {
    if (args.length !== 4) {
      throw new Error(
        "Please provide exactly 4 arguments: 'topic name', 'user', 'password', 'host'"
      );
    }

    const t = args[0];
    const user = args[1];
    const pw = args[2];
    const host = args[3];

    const brokerUrl = `mqtt://${host}`;
    const options = {
      clientId: 'node' + Math.floor(Math.random() * 899999 + 100000).toString(),
      username: user,
      password: pw
    };

    const c = mqtt.connect(brokerUrl, options);
    let counter = 0;

    c.on('connect', function () {
      console.log(`Client ${options.clientId} connected to MQTT Broker`);
      subscribeTo(c, t);
      // publishMsg(c, t, 1);
    });

    c.on('message', (t, payload) => {
      counter += 1;
      console.log(`Received Message [${counter}]: ${t}\n${payload.toString()}`);
    });

    c.on('error', function (error) {
      console.error(`Error: ${error}`);
    });
  } catch (error) {
    console.error(error);
  }
}
