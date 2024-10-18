/* eslint-disable camelcase */
/* eslint-disable no-unused-vars */

import axios from 'axios';
import _ from 'underscore';
import { halt } from '../../../common/helper.js';
import { runQuery } from '../runQuery.js';
import { Component, Method } from '../Support.js';

const LOGIN_ROUTE = '/auth/v2/login';
const EULA_ROUTE = '/auth/v2/eula';
const CHANGE_PW_ROUTE = '/auth/v2/password';
const CONNECTORS_ROUTE_GQL = '/cc/v2';
const HEADERS = {
  'Content-Type': 'application/json'
};

const url = process.env.LE_TEST_URL;
const defaultPasswordLE = 'litmusedge';

export async function checkFirstLogin() {
  let loginSuccess = await checkDefaultLogin();
  if (loginSuccess) {
    const token = await login(true);
    const version = await getEULAVersion(token);
    await acceptEULA(token, version);
    return changeDefaultPassword(token);
  }
  return;
}

export async function checkDefaultLogin() {
  try {
    const response = await axios.post(
      url + LOGIN_ROUTE,
      {
        username: process.env.TEST_USERNAME || process.env.LE_TEST_USERNAME,
        password: defaultPasswordLE
      },
      {
        headers: HEADERS
      }
    );
    return response.status === 200;
  } catch (error) {
    return false;
  }
}

export async function login(defaultLogIn = false) {
  let password = process.env.TEST_PASSWORD || process.env.LE_TEST_PASSWORD;
  if (defaultLogIn) {
    password = defaultPasswordLE;
  }
  let response = await axios.post(
    url + LOGIN_ROUTE,
    {
      username: process.env.TEST_USERNAME || process.env.LE_TEST_USERNAME,
      password: password
    },
    {
      headers: HEADERS
    }
  );
  return response.data.jwtAccess;
}

export async function getEULAVersion(token) {
  HEADERS['Cookie'] = `jwtAccess=${token};`;
  let response = await axios.get(url + EULA_ROUTE, {
    headers: HEADERS
  });
  return response.data.version;
}

export async function acceptEULA(token, version) {
  HEADERS['Cookie'] = `jwtAccess=${token};`;
  return axios.put(
    url + EULA_ROUTE,
    {
      agree: true,
      version: version
    },
    {
      headers: HEADERS
    }
  );
}

export async function changeDefaultPassword(token) {
  HEADERS['Cookie'] = `jwtAccess=${token};`;
  let response = await axios.put(
    url + CHANGE_PW_ROUTE,
    {
      newPassword: process.env.TEST_PASSWORD || process.env.LE_TEST_PASSWORD,
      currentPassword: defaultPasswordLE
    },
    {
      headers: HEADERS
    }
  );
  return response;
}

export class LE {
  constructor(url, token) {
    this.url = url + CONNECTORS_ROUTE_GQL;
    this.token = token;
    this.wait = halt;
  }

  filterConnector(response, id) {
    const foundConnector = _.where(response.data.data.ListInstances, {
      InstanceID: id
    });
    if (foundConnector) {
      return foundConnector[0];
    }

    return new Error('Connector not found.');
  }

  async createConnector(
    name,
    unsAccountToken,
    skipVerify = true,
    enabled = false,
    logEnabled = true
  ) {
    return runQuery(
      this.url,
      this.token,
      Component.LE,
      Method.MUTATION,
      'CreateInstance',
      {
        input: {
          ProviderID: 'litmus-uns',
          Enabled: enabled,
          ErrorLogging: logEnabled,
          Config: `{"insecureSkipVerify":${skipVerify},"name":"${name}","token":"${unsAccountToken}","workersCount":100}`
        }
      },
      true
    );
  }

  async updateConnector(
    id,
    name,
    unsAccountToken,
    skipVerify = true,
    logEnabled = true
  ) {
    return runQuery(
      this.url,
      this.token,
      Component.LE,
      Method.MUTATION,
      'UpdateInstance',
      {
        input: {
          InstanceID: id,
          ErrorLogging: logEnabled,
          Config: `{"insecureSkipVerify":${skipVerify},"name":"${name}","token":"${unsAccountToken}","workersCount":100}`
        }
      },
      true
    );
  }

  async listConnectors() {
    return runQuery(
      this.url,
      this.token,
      Component.LE,
      Method.QUERY,
      'ListInstances',
      {
        input: {}
      },
      true
    );
  }
}
