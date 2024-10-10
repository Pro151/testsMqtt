/* eslint-disable camelcase */
/* eslint-disable no-unused-vars */

import axios from 'axios';
import _ from 'underscore';

const TOKEN_ROUTE_MASTER = '/auth/realms/master/protocol/openid-connect/token';
const TOKEN_ROUTE = '/auth/realms/standalone/protocol/openid-connect/token';
const HEADERS = {
  'Content-Type': 'application/x-www-form-urlencoded'
};

export async function keycloakGetAdminToken(url) {
  let response = await axios.post(
    url + TOKEN_ROUTE_MASTER,
    {
      client_id: 'admin-cli',
      grant_type: 'password',
      username: 'kadmin',
      password:
        process.env.CUSTOM_KEYCLOAK_PASSWORD ||
        process.env.KEYCLOAK_ADMIN_PASSWORD,
      scope: 'openid'
    },
    {
      headers: HEADERS
    }
  );
  return response.data.access_token;
}

export async function authenticate(url) {
  let response = await axios.post(
    url + TOKEN_ROUTE,
    {
      client_id: 'ide-ui',
      grant_type: 'password',
      username: 'admin',
      password: process.env.TEST_PASSWORD,
      scope: 'openid'
    },
    {
      headers: HEADERS
    }
  );
  return response.data.access_token;
}

// Users
export async function keycloakGetIDEUserID(url, token) {
  let response = await axios.get(
    url + '/auth/admin/realms/standalone/users?first=0&max=100',
    {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      }
    }
  );

  let users = response.data;
  let userObject = _.where(users, { username: 'admin' })[0];
  return userObject.id;
}

export async function keycloakUserResetPassword(url, token, id) {
  return axios.put(
    url + `/auth/admin/realms/standalone/users/${id}/reset-password`,
    {
      type: 'password',
      temporary: false,
      value: process.env.TEST_PASSWORD
    },
    {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      }
    }
  );
}

// Clients
export async function keycloakGetIDEClientID(url, token) {
  let response = await axios.get(
    url + '/auth/admin/realms/standalone/clients?first=0&max=100',
    {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      }
    }
  );

  let clients = response.data;
  let clientObject = _.where(clients, { clientId: 'ide-ui' })[0];
  return clientObject.id;
}

export async function keycloakGetIDEClient(url, token, clientID) {
  let response = await axios.get(
    url + `/auth/admin/realms/standalone/clients/${clientID}`,
    {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      }
    }
  );
  return response.data;
}

export async function keycloakEnableIDEClientAuthentication(
  url,
  token,
  clientID,
  data
) {
  data.publicClient = false;
  data.attributes['oidc.ciba.grant.enabled'] = 'false';
  return axios.put(
    url + `/auth/admin/realms/standalone/clients/${clientID}`,
    data,
    {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      }
    }
  );
}

export async function keycloakGetIDEClientSecret(url, token, clientID) {
  let response = await axios.get(
    url + `/auth/admin/realms/standalone/clients/${clientID}/client-secret`,
    {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      }
    }
  );
  return response.data.value;
}

export async function changeInitialPassword(url) {
  const adminToken = await keycloakGetAdminToken(url).catch((err) => {
    throw new Error(
      `${err.name} \nPlease check your environment URL or credentials.\nURL received: ${url}`
    );
  });
  const userId = await keycloakGetIDEUserID(url, adminToken);
  return (await keycloakUserResetPassword(url, adminToken, userId)).status;
}
