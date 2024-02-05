/* eslint-disable no-unused-vars */
import axios from 'axios';
import * as APIs from '../../../../assets/account-apis.json';
import { GQL_ENDPOINT } from '../accounts';
import _ from 'underscore';

export async function getAccountId(token, username) {
  let response = await axios({
    url: GQL_ENDPOINT,
    method: 'post',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    data: {
      operationName: 'Account',
      query: APIs.account.query.account,
      variables: {}
    }
  });

  let accountId;
  const foundAccount = _.find(response.data.data.account, { username });
  if (foundAccount) {
    accountId = foundAccount.id;
  }

  return accountId;
}
