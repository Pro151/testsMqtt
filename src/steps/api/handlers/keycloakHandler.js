/* eslint-disable camelcase */
import axios from 'axios';

const TOKEN_ROUTE = '/auth/realms/standalone/protocol/openid-connect/token';
const HEADERS = {
  'Content-Type': 'application/x-www-form-urlencoded'
};

export async function authenticate() {
  let response = await axios.post(
    Cypress.env('TEST_URL') + TOKEN_ROUTE,
    {
      client_id: 'ide-ui',
      grant_type: 'password',
      username: 'admin',
      password: Cypress.env('TEST_PASSWORD'),
      scope: 'openid'
    },
    {
      headers: HEADERS
    }
  );
  return response.data.access_token;
}
