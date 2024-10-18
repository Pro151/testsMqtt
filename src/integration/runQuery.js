import axios from 'axios';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const APIs = require('../../assets/APIs.json');

let headers = {
  'Content-Type': 'application/json',
  Authorization: ''
};

export async function runQuery(
  url,
  tkn,
  cmp,
  method,
  action,
  input = {},
  le = false
) {
  const q = APIs[cmp][method][action];
  headers['Authorization'] = `Bearer ${tkn}`;

  if (!le) {
    url = `${url}/mqtt/gql`;
  }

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
