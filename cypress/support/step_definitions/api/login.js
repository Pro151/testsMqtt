/* eslint-disable camelcase */

import { Given } from '@badeball/cypress-cucumber-preprocessor';
import { rq } from './handlers/keycloakHandler';
import 'cypress-keycloak';

//#region common
Given(/^I log in via API$/, () => {
  cy.login({
    root: rq.url,
    realm: 'standalone',
    username: rq.body.username,
    password: rq.body.password,
    client_id: rq.body.client_id,
    redirect_uri: rq.url + '/'
  });
  cy.wait(Cypress.env('wait2'));
});
//#endregion
