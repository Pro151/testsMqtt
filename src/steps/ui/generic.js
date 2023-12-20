import { Given, When } from '@badeball/cypress-cucumber-preprocessor';
import SideNav from '../../pages/construct/ide.sidenav';
import { getFromFactory } from '../../pages/construct/ide.factory';
import { unwrap } from '../../pages/construct/helper';

Given(/^I visit IDE '(.*)' url$/, (route) => {
  route = route.toLowerCase();
  cy.visit(`${route}`);
});

When('I reload the current page', () => {
  cy.reload();
});

When(/^I open '(.*)' (menu item|sub-menu item)$/, (menuItem, spec) => {
  const waitTime = Cypress.env('wait1');
  if (spec === 'menu item') {
    SideNav[menuItem.toLowerCase()].click().wait(waitTime);
  } else if (spec === 'sub-menu item') {
    SideNav.getSubMenuItem(menuItem).click().wait(waitTime);
  }
  let cmp = getFromFactory(menuItem);
  return cmp['identifier'];
});

When(
  /^I (click|force-click|click-wait) on the (.*) element on the '(.*)' page$/,
  (x, el, page, t = 500) => {
    let force = { force: false };

    if (x === 'click-wait') {
      t = Cypress.env('waitShort');
    } else if (x === 'force-click') {
      force.force = true;
    }

    page = page.toLowerCase();
    let pg = getFromFactory(page);
    return pg[el].click(force).wait(t);
  }
);

When(
  /^I (set|set-wait) '(.*)' text in the (.*) element on the '(.*)' page$/,
  (x, txt, el, page, t = 500) => {
    if (x === 'set-wait') {
      t = Cypress.env('waitShort');
    }
    txt = unwrap(txt);
    page = page.toLowerCase();
    let pg = getFromFactory(page);
    return pg[el].click().clear().type(txt).wait(t);
  }
);

When(/^I select '(.*)' tab on the '(.*)' page$/, (tab, page) => {
  let pg = getFromFactory(page);
  return pg.selectTab(tab);
});

When(
  /^I select '(.*)' option for '(.*)' on the '(.*)' page$/,
  (option, id, page) => {
    let pg = getFromFactory(page);
    return pg.selectOption(option, id);
  }
);

When(/^I open options for table item '(.*)' in the '(.*)' page$/, (n, page) => {
  n = unwrap(n);
  let pg = getFromFactory(page);
  return pg.selectOptions(n).click({ force: true }).wait(Cypress.env('wait1'));
});
