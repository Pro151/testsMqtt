import { When, Then } from '@badeball/cypress-cucumber-preprocessor';
import { getFromFactory } from '../../step_definitions/ui/pages/construct/ide.factory';
import { unwrap, setValue, getValue } from '../../../../common/helper';

When(
  /^I copy-to-clipboard as '(.*)' from (.*) element on the '(.*)' page$/,
  (alias, el, page) => {
    let pg = getFromFactory(page);
    alias = unwrap(alias);
    return pg[el].invoke('val').then((txtVal) => setValue(alias, txtVal));
  }
);

Then(
  /^I paste-from-clipboard as '(.*)' in (.*) element on the '(.*)' page$/,
  (alias, el, page) => {
    const waitTime = Cypress.env('wait1');
    let pg = getFromFactory(page);
    alias = unwrap(alias);
    return pg[el].click().clear().type(getValue(alias)).wait(waitTime);
  }
);

Then(
  /^I check that '(.*)' connector is in status '(.*)' on the 'Integrations' page$/,
  (connectorIdentifier, status) => {
    let pg = getFromFactory('Integrations');

    return pg
      .getConnectorStatus(connectorIdentifier, status)
      .should('be.visible');
  }
);
