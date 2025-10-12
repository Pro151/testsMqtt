import mqtt from 'mqtt';

export function createMqttClient(mqttUrl, username, password, options = {}) {
  const defaultOptions = {
    clientId: username,
    username: username,
    password: password,
    clean: true,
    ...options
  };
  return mqtt.connect(mqttUrl, defaultOptions);
}

export function waitForConnection(client, timeout = 5000) {
  return new Promise((resolve, reject) => {
    if (client.connected) {
      resolve();
      return;
    }
    const timer = setTimeout(() => {
      reject(new Error('Connection timeout'));
    }, timeout);
    client.once('connect', () => {
      clearTimeout(timer);
      resolve();
    });
    client.once('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

export function waitForMessage(client, topic, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      client.removeListener('message', handler);
      reject(new Error('Message timeout'));
    }, timeout);

    const handler = (t, message) => {
      if (t === topic) {
        clearTimeout(timer);
        client.removeListener('message', handler);
        resolve(message.toString());
      }
    };

    client.on('message', handler);
  });
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
