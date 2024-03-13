import axios from 'axios';
import { createRequire } from 'module';
import dotenv from 'dotenv';
const require = createRequire(import.meta.url);
const APIs = require('../../assets/account-apis.json');

dotenv.config();

let headers = {
  'Content-Type': 'application/json',
  Authorization: ''
};

export async function runQuery(url, tkn, cmp, method, action, input = {}) {
  const q = APIs[cmp][method][action];
  headers['Authorization'] = `Bearer ${tkn}`;

  url = `${url}/mqtt/gql`;
  return axios.post(
    url,
    {
      operationName: action,
      query: q,
      variables: input
    },
    {
      headers: headers
    }
  );
}
