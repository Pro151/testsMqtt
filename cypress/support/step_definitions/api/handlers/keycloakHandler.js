/* eslint-disable camelcase */
import axios from 'axios';

const TOKEN_ROUTE = '/auth/realms/standalone/protocol/openid-connect/token';
const HEADERS = {
  'Content-Type': 'application/x-www-form-urlencoded'
};
export const rq = {
  url: Cypress.env('TEST_URL'),
  full_url: Cypress.env('TEST_URL') + TOKEN_ROUTE,
  body: {
    client_id: 'ide-ui',
    grant_type: 'password',
    username: 'admin',
    password: Cypress.env('TEST_PASSWORD'),
    scope: 'openid'
  },
  headers: {
    headers: HEADERS
  }
};

export async function authenticate() {
  let response = await axios.post(rq.full_url, rq.body, rq.headers);
  return response.data.access_token;
}
