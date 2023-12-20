import { When, Then } from '@badeball/cypress-cucumber-preprocessor';
import { getFromFactory } from '../../pages/construct/ide.factory';
import { unwrap, dataDump } from '../../pages/construct/helper';

When(
  /^I copy-to-clipboard as '(.*)' from (.*) element on the '(.*)' page$/,
  (alias, el, page) => {
    let pg = getFromFactory(page);
    alias = unwrap(alias);
    return pg[el]
      .invoke('val')
      .then((txtVal) => dataDump('set', alias, txtVal));
  }
);

Then(
  /^I paste-from-clipboard as '(.*)' in (.*) element on the '(.*)' page$/,
  (alias, el, page) => {
    const waitTime = Cypress.env('wait1');
    let pg = getFromFactory(page);
    alias = unwrap(alias);
    return pg[el].click().clear().type(dataDump('get', alias)).wait(waitTime);
  }
);
