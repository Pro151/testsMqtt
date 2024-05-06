/* eslint-disable no-console */
/* eslint-disable no-unused-vars */

import * as chai from 'chai';
import * as MQTT from 'async-mqtt';
import { unwrap } from '../../../src/pages/construct/helper.js';
import {
  keycloakGetAdminToken,
  keycloakGetIDEUserID,
  keycloakUserResetPassword,
  authenticate
} from '../../../src/integration/handlers/keycloak.js';
import { UNS } from '../../../src/integration/handlers/UNS.js';

const expect = chai.expect;

describe('@local - Run specific tests locally', async function () {
  let url;

  before(async function () {
    url = process.env.TEST_URL;

    const adminToken = await keycloakGetAdminToken(url);
    const userId = await keycloakGetIDEUserID(url, adminToken);
    return keycloakUserResetPassword(url, adminToken, userId);
  });
});
