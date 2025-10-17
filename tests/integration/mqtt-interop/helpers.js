import mqtt from 'mqtt';

/**
 * Creates an MQTT client with the specified configuration
 * @param {string} mqttUrl - MQTT broker URL
 * @param {string} username - Username for authentication
 * @param {string} password - Password for authentication
 * @param {Object} options - Additional MQTT client options
 * @returns {mqtt.MqttClient} MQTT client instance
 */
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

/**
 * Waits for the MQTT client to connect
 * @param {mqtt.MqttClient} client - MQTT client instance
 * @param {number} timeout - Timeout in milliseconds (default: 5000)
 * @returns {Promise<Object>} Resolves with CONNACK packet
 */
export function waitForConnection(client, timeout = 5000) {
  return new Promise((resolve, reject) => {
    if (client.connected) {
      resolve({ alreadyConnected: true });
      return;
    }
    const timer = setTimeout(() => {
      client.removeListener('connect', connectHandler);
      client.removeListener('error', errorHandler);
      reject(new Error('Connection timeout'));
    }, timeout);
    const connectHandler = (connack) => {
      clearTimeout(timer);
      client.removeListener('error', errorHandler);
      resolve(connack);
    };
    const errorHandler = (err) => {
      clearTimeout(timer);
      client.removeListener('connect', connectHandler);
      reject(err);
    };
    client.once('connect', connectHandler);
    client.once('error', errorHandler);
  });
}
/**
 * Waits for a message on a specific topic
 * Note: This should be called BEFORE the message is expected to arrive
 * @param {mqtt.MqttClient} client - MQTT client instance
 * @param {string} topic - Topic to wait for message on
 * @param {number} timeout - Timeout in milliseconds (default: 5000)
 * @returns {Promise<string>} Resolves with message content as string
 */
export function waitForMessage(client, topic, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      client.removeListener('message', handler);
      reject(new Error(`Message timeout after ${timeout}ms for topic: ${topic}`));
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

/**
 * Sets up a message capture that can be awaited later
 * Use this when you need to set up the listener before connecting
 * @param {mqtt.MqttClient} client - MQTT client instance
 * @param {string} topic - Topic to capture message from
 * @param {number} timeout - Timeout in milliseconds (default: 5000)
 * @returns {Promise<string>} Promise that resolves with message content
 */
export function captureMessage(client, topic, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      client.removeListener('message', handler);
      reject(new Error(`Message capture timeout after ${timeout}ms for topic: ${topic}`));
    }, timeout);

    const handler = (t, message) => {
      if (t === topic) {
        clearTimeout(timer);
        client.removeListener('message', handler);
        resolve(message.toString());
      }
    };

    // Set up listener immediately, even before connection
    client.on('message', handler);
  });
}

/**
 * Waits for any message on any topic
 * @param {mqtt.MqttClient} client - MQTT client instance
 * @param {number} timeout - Timeout in milliseconds (default: 5000)
 * @returns {Promise<Object>} Resolves with {topic, message}
 */
export function waitForAnyMessage(client, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      client.removeListener('message', handler);
      reject(new Error(`No message received within ${timeout}ms`));
    }, timeout);

    const handler = (topic, message) => {
      clearTimeout(timer);
      client.removeListener('message', handler);
      resolve({
        topic: topic,
        message: message.toString()
      });
    };

    client.on('message', handler);
  });
}

/**
 * Subscribes to a topic and waits for acknowledgment
 * @param {mqtt.MqttClient} client - MQTT client instance
 * @param {string|string[]} topic - Topic(s) to subscribe to
 * @param {Object} options - Subscription options (e.g., {qos: 1})
 * @param {number} timeout - Timeout in milliseconds (default: 5000)
 * @returns {Promise<Array>} Resolves with granted subscriptions
 */
export function subscribe(client, topic, options = {}, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Subscribe timeout after ${timeout}ms for topic: ${topic}`));
    }, timeout);

    client.subscribe(topic, options, (err, granted) => {
      clearTimeout(timer);
      if (err) {
        reject(err);
      } else {
        resolve(granted);
      }
    });
  });
}

/**
 * Publishes a message and waits for acknowledgment
 * @param {mqtt.MqttClient} client - MQTT client instance
 * @param {string} topic - Topic to publish to
 * @param {string|Buffer} message - Message content
 * @param {Object} options - Publish options (e.g., {qos: 1})
 * @param {number} timeout - Timeout in milliseconds (default: 5000)
 * @returns {Promise<void>} Resolves when publish is acknowledged
 */
export function publish(client, topic, message, options = {}, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Publish timeout after ${timeout}ms for topic: ${topic}`));
    }, timeout);

    client.publish(topic, message, options, (err) => {
      clearTimeout(timer);
      if (err) {
        reject(err);
      } else {
        resolve();
      }
    });
  });
}

/**
 * Unsubscribes from a topic and waits for acknowledgment
 * @param {mqtt.MqttClient} client - MQTT client instance
 * @param {string|string[]} topic - Topic(s) to unsubscribe from
 * @param {number} timeout - Timeout in milliseconds (default: 5000)
 * @returns {Promise<void>} Resolves when unsubscribe is acknowledged
 */
export function unsubscribe(client, topic, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Unsubscribe timeout after ${timeout}ms for topic: ${topic}`));
    }, timeout);

    client.unsubscribe(topic, (err) => {
      clearTimeout(timer);
      if (err) {
        reject(err);
      } else {
        resolve();
      }
    });
  });
}

/**
 * Waits for client to disconnect
 * @param {mqtt.MqttClient} client - MQTT client instance
 * @param {number} timeout - Timeout in milliseconds (default: 5000)
 * @returns {Promise<void>} Resolves when client disconnects
 */
export function waitForDisconnect(client, timeout = 5000) {
  return new Promise((resolve, reject) => {
    if (!client.connected) {
      resolve();
      return;
    }

    const timer = setTimeout(() => {
      client.removeListener('close', closeHandler);
      reject(new Error('Disconnect timeout'));
    }, timeout);

    const closeHandler = () => {
      clearTimeout(timer);
      resolve();
    };

    client.once('close', closeHandler);
  });
}

/**
 * Ends the MQTT client connection
 * @param {mqtt.MqttClient} client - MQTT client instance
 * @param {boolean} force - Force close without waiting for in-flight messages
 * @param {Object} options - Disconnect options (MQTT v5 properties)
 * @param {number} timeout - Timeout in milliseconds (default: 5000)
 * @returns {Promise<void>} Resolves when client is closed
 */
export function endClient(client, force = false, options = {}, timeout = 5000) {
  return new Promise((resolve, reject) => {
    if (!client.connected && !client.reconnecting) {
      resolve();
      return;
    }

    const timer = setTimeout(() => {
      reject(new Error('End client timeout'));
    }, timeout);

    client.end(force, options, () => {
      clearTimeout(timer);
      resolve();
    });
  });
}

/**
 * Checks if message arrives within timeout (non-throwing)
 * @param {mqtt.MqttClient} client - MQTT client instance
 * @param {string} topic - Topic to check for message
 * @param {number} timeout - Timeout in milliseconds (default: 2000)
 * @returns {Promise<string|null>} Resolves with message or null if timeout
 */
export function checkForMessage(client, topic, timeout = 2000) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      client.removeListener('message', handler);
      resolve(null);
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

/**
 * Collects multiple messages for a duration
 * @param {mqtt.MqttClient} client - MQTT client instance
 * @param {string} topic - Topic to collect messages from (optional, null for all)
 * @param {number} duration - Duration to collect messages in milliseconds
 * @returns {Promise<Array>} Resolves with array of {topic, message} objects
 */
export function collectMessages(client, topic = null, duration = 2000) {
  return new Promise((resolve) => {
    const messages = [];
    const handler = (t, message) => {
      if (!topic || t === topic) {
        messages.push({
          topic: t,
          message: message.toString(),
          timestamp: Date.now()
        });
      }
    };

    client.on('message', handler);

    setTimeout(() => {
      client.removeListener('message', handler);
      resolve(messages);
    }, duration);
  });
}

/**
 * Sleep/delay utility
 * @param {number} ms - Milliseconds to sleep
 * @returns {Promise<void>} Resolves after specified time
 */
export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Waits for a specific event on the client
 * @param {mqtt.MqttClient} client - MQTT client instance
 * @param {string} eventName - Name of the event to wait for
 * @param {number} timeout - Timeout in milliseconds (default: 5000)
 * @returns {Promise<any>} Resolves with event data
 */
export function waitForEvent(client, eventName, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      client.removeListener(eventName, handler);
      reject(new Error(`Event '${eventName}' timeout after ${timeout}ms`));
    }, timeout);

    const handler = (...args) => {
      clearTimeout(timer);
      resolve(args.length === 1 ? args[0] : args);
    };

    client.once(eventName, handler);
  });
}




/*import mqtt from 'mqtt';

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
*/