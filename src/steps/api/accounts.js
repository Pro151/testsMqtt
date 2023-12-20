import { Given, Then } from '@badeball/cypress-cucumber-preprocessor';
import { authenticate } from './handlers/keycloakHandler';
import { unwrap, analyze } from '../../pages/construct/helper';
import * as ACCOUNT_MUTATIONS from '../../../assets/account.mutation.json';
import * as ACCOUNT_QUERIES from '../../../assets/account.query.json';

const MQTT_GQL_ROUTE = '/mqtt/gql';
const GQL_ENDPOINT = Cypress.env('TEST_URL') + MQTT_GQL_ROUTE;

//#region Query
Then(
  /^I test 'Account' query with username '(.*)' expecting that:$/,
  (uname, datatable) => {
    cy.wrap(authenticate())
      .then((tkn) =>
        cy.request({
          method: 'POST',
          url: GQL_ENDPOINT,
          body: {
            operationName: ACCOUNT_QUERIES.account.operationName,
            query: ACCOUNT_QUERIES.account.query,
            variables: ACCOUNT_QUERIES.account.variables
          },
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tkn}`
          }
        })
      )
      .then((response) => {
        analyze(response, datatable.hashes());
        cy.wrap(response.body.data)
          .its('account')
          .should('not.be.empty')
          .then((list) => Cypress._.map(list, 'username'))
          .should('include', unwrap(uname));
      });
  }
);
//#endregion

//#region Mutation
Given(
  /^I (test|run) 'accountCreate' mutation with username '(.*)' expecting that:$/,
  (useCase, uname, datatable) => {
    cy.wrap(authenticate())
      .then((tkn) =>
        cy.request({
          method: 'POST',
          url: GQL_ENDPOINT,
          body: {
            operationName: 'accountCreate',
            query: ACCOUNT_MUTATIONS.accountCreate,
            variables: { input: { username: unwrap(uname) } }
          },
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${tkn}`
          }
        })
      )
      .then((response) => {
        if (useCase === 'test') {
          return analyze(response, datatable.hashes());
        } else {
          return;
        }
      });
  }
);
//#endregion
