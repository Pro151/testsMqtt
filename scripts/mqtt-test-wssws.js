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
  setTimeout(() => publishMsg(client, topic, number + 1), 3000);
}

if (args[0] === '--projectRoot') {
  // Placeholder for project root handling if necessary
} else {
  try {
    if (args.length !== 4) {
      throw new Error(
        "Please provide exactly 4 arguments: 'topic name', 'user', 'password', 'host'"
      );
    }

    const topic = args[0];
    const user = args[1];
    const password = args[2];
    let host = args[3];

    // Validate host and append the correct port if missing
    let brokerUrl;
    let protocol;

    if (host.startsWith('wss://')) {
      protocol = 'WSS';
      const url = new URL(host);
      if (!url.port) {
        host += ':8882'; // Append port 8882 if missing
      }
      brokerUrl = host;
    } else if (host.startsWith('ws://')) {
      protocol = 'WS';
      const url = new URL(host);
      if (!url.port) {
        host += ':1882'; // Append port 1882 if missing
      }
      brokerUrl = host;
    } else {
      throw new Error(
        "Invalid host. Host must start with 'wss://' or 'ws://'."
      );
    }

    const options = {
      clientId: 'node' + Math.floor(Math.random() * 899999 + 100000).toString(),
      username: user,
      password: password,
      reconnectPeriod: 1000, // Auto-reconnect every 1 second
      protocolId: 'MQTT',
      protocolVersion: 4,
      clean: true
    };

    console.log(
      `Connecting to broker: ${brokerUrl} using protocol: ${protocol}`
    );

    const client = mqtt.connect(brokerUrl, options);
    let messageCounter = 0;

    client.on('connect', function () {
      console.log(
        `Client ${options.clientId} connected to UNS via ${protocol}`
      );
      subscribeTo(client, topic);
      // Uncomment to start publishing messages
      // publishMsg(client, topic, 1);
    });

    client.on('message', (topic, payload) => {
      messageCounter += 1;
      console.log(
        `Received Message [${messageCounter}]: ${topic}\n${payload.toString()}`
      );
    });

    client.on('error', function (error) {
      console.error(`Error: ${error}`);
    });

    client.on('offline', function () {
      console.warn('Client is offline. Reconnecting...');
    });

    client.on('reconnect', function () {
      console.log('Attempting to reconnect...');
    });

    client.on('close', function () {
      console.log('Connection closed.');
    });
  } catch (error) {
    console.error(error);
  }
}
