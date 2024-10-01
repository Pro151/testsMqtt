/* eslint-disable no-console */
/* eslint-disable no-unused-vars */

import * as MQTT from 'async-mqtt';
import { getValue, setValue } from '../../common/helper.js';

export async function connect(brokerUrl, username, password) {
  const details = {
    clientId: username,
    username: username,
    password: password
  };
  let client = MQTT.connect(brokerUrl, details);
  setValue(username, client);
  return 'success';
}

export async function disconnect(username) {
  let client = getValue(username);
  await client.end();
  return 'success';
}
