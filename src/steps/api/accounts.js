import { Given, Then } from '@badeball/cypress-cucumber-preprocessor';
import { authenticate } from './handlers/keycloakHandler';
import { getAccountId } from './handlers/securityHandler';
import {
  unwrap,
  compare,
  getValue,
  setValue
} from '../../pages/construct/helper';
import * as APIs from '../../../assets/account-apis.json';

const MQTT_GQL_ROUTE = '/mqtt/gql';
export const GQL_ENDPOINT = Cypress.env('TEST_URL') + MQTT_GQL_ROUTE;

//#region Assert
Then(/^I expect that:$/, (datatable) => {
  let response = getValue('response');

  datatable.hashes().forEach((item) => {
    const { Check, Condition, Value } = item;
    const check = compare('assert', Check, Condition, unwrap(Value));
    check(response);
  });
});

Then(/^I compare old data with the new data expecting that:$/, (datatable) => {
  let responseOld = getValue('old');
  let responseNew = getValue('new');

  datatable.hashes().forEach((item) => {
    const { Check, Condition, Value } = item;

    const check = compare('compare', Check, Condition, Value);
    check(responseOld, responseNew);
  });
});
//#endregion

//#region Query
Given(/^I (test|run) 'Account' query with username '(.*)'$/, (use, uname) => {
  cy.wrap(authenticate())
    .then((tkn) =>
      cy.graphQL(tkn, GQL_ENDPOINT, 'POST', {
        operationName: 'Account',
        query: APIs.account.query.account,
        variables: {}
      })
    )
    .then((response) => {
      setValue('response', response);
      cy.wrap(response.body.data)
        .its('account')
        .should('not.be.empty')
        .then((list) => Cypress._.map(list, 'username'))
        .should('include', unwrap(uname));
    });
});
//#endregion

//#region Mutation
Given(
  /^I (test|run) 'accountCreate' mutation with username '(.*)'$/,
  (use, uname) => {
    uname = unwrap(uname);
    cy.wrap(authenticate())
      .then((tkn) =>
        cy.graphQL(tkn, GQL_ENDPOINT, 'POST', {
          operationName: 'accountCreate',
          query: APIs.account.mutation.accountCreate,
          variables: { input: { username: uname } }
        })
      )
      .then((response) => {
        setValue('old', response);
        setValue('response', response);
        setValue(uname, response.body.data.accountCreate.password);
      });
  }
);

Given(
  /^I (test|run) 'accountUpdate' mutation with username '(.*)'$/,
  (use, uname) => {
    cy.wrap(authenticate())
      .then((tkn) => {
        cy.wrap(getAccountId(tkn, unwrap(uname))).then((accId) => {
          cy.graphQL(tkn, GQL_ENDPOINT, 'POST', {
            operationName: 'accountUpdate',
            query: APIs.account.mutation.accountUpdate,
            variables: { input: { acctId: accId } }
          });
        });
      })
      .then((response) => {
        setValue('response', response);
        setValue('new', response);
      });
  }
);

Given(
  /^I (test|give) '(.*)' permissions on '(.*)' topic for '(.*)' account$/,
  (use, perm, topic, acc) => {
    acc = unwrap(acc);
    topic = unwrap(topic);

    const Permisions = {
      publish: 'Pub',
      subscribe: 'Sub',
      publishsubscribe: 'PubSub',
      deny: 'Deny'
    };

    cy.log('Account: ' + acc);
    cy.log('Topic: ' + topic);

    cy.wrap(authenticate())
      .then((tkn) => {
        cy.wrap(getAccountId(tkn, acc)).then((accId) => {
          cy.graphQL(tkn, GQL_ENDPOINT, 'POST', {
            operationName: 'accountAddRules',
            query: APIs.account.mutation.accountAddRules,
            variables: {
              input: {
                acctId: accId,
                rules: [{ path: topic, perm: Permisions[perm.toLowerCase()] }]
              }
            }
          });
        });
      })
      .then((response) => {
        setValue('response', response);
      });
  }
);
//#endregion
