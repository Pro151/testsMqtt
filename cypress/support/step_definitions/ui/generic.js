import { Given, When, Then } from '@badeball/cypress-cucumber-preprocessor';
import SideNav from '../../step_definitions/ui/pages/construct/ide.sidenav';
import { getFromFactory } from '../../step_definitions/ui/pages/construct/ide.factory';
import { unwrap, replace } from '../../../../common/helper';

Given(/^I visit IDE '(.*)' url$/, (route) => {
  route = route.toLowerCase();
  cy.visit(`${route}`);
});

Given(/^I wait (.*) second-s$/, (sec) => {
  cy.wait(sec * 1000);
});

When('I reload the current page', () => {
  cy.log('Refreshing browser ..');
  cy.wait(Cypress.env('wait1'));
  cy.reload();
});

When(/^I open '(.*)' (menu item|sub-menu item)$/, (menuItem, spec) => {
  const waitTime = Cypress.env('wait2');
  if (spec === 'menu item') {
    SideNav[menuItem.toLowerCase()].click().wait(waitTime);
  } else if (spec === 'sub-menu item') {
    SideNav.getSubMenuItem(menuItem).click().wait(waitTime);
  }
  let cmp = getFromFactory(menuItem);
  return cmp['identifier'];
});

When(
  /^I (click|force-click|click-wait|wait-click) on the (.*) element on the '(.*)' page$/,
  (x, el, page, t = 500) => {
    let force = { force: false };

    if (x === 'click-wait') {
      t = Cypress.env('waitShort');
    } else if (x === 'force-click') {
      force.force = true;
    } else if (x === 'wait-click') {
      cy.wait(Cypress.env('waitShort'));
    }

    page = page.toLowerCase();
    let pg = getFromFactory(page);
    cy.log('Click: ' + el);
    return pg[el].first().click(force).wait(t);  // ← FIXED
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
    cy.log('Set txt: ' + txt);
    return pg[el].first().click().clear().type(txt).wait(t);  // ← FIXED
  }
);

When(/^I select '(.*)' tab on the '(.*)' page$/, (tab, page) => {
  let pg = getFromFactory(page);
  cy.log('Select tab: ' + tab);
  return pg.selectTab(tab);
});

When(
  /^I (enable|disable) (.*) switch in the '(.*)' page$/,
  (action, el, page) => {
    let pg = getFromFactory(page);

    if (action === 'enable') {
      pg[el].first().check({ force: true }).wait(Cypress.env('wait1'));  // ← FIXED
    } else if (action === 'disable') {
      pg[el].first().uncheck({ force: true }).wait(Cypress.env('wait1'));  // ← FIXED
    }
  }
);

When(
  /^I select '(.*)' option for '(.*)' in the '(.*)' page$/,
  (option, id, page) => {
    option = unwrap(option);
    let pg = getFromFactory(page);
    cy.log('Select option: ' + option);
    return pg.selectOption(option, id);
  }
);

Then(
  /^I check that (.*) element with '(.*)' text is (displayed|not displayed) in the '(.*)' page$/,
  (el, txt, c, page) => {
    let pg = getFromFactory(page);
    if (c === 'displayed') {
      pg[el].contains(replace(txt)).should('exist');
    } else if (c === 'not displayed') {
      pg[el].contains(replace(txt)).should('not.exist');
    }
  }
);

When(
  /^I click on '(.*)' actionMenu button in the '(.*)' page$/,
  (accname, page) => {
    accname = unwrap(accname);
    let pg = getFromFactory(page);
    cy.log('Clicking action menu for: ' + accname);
    return pg
      .actionMenu(accname)
      .first()  // ← FIXED
      .should('be.visible')
      .click()
      .wait(Cypress.env('wait1'));
  }
);


/*import { Given, When, Then } from '@badeball/cypress-cucumber-preprocessor';
import SideNav from '../../step_definitions/ui/pages/construct/ide.sidenav';
import { getFromFactory } from '../../step_definitions/ui/pages/construct/ide.factory';
import { unwrap, replace } from '../../../../common/helper';

Given(/^I visit IDE '(.*)' url$/, (route) => {
  route = route.toLowerCase();
  cy.visit(`${route}`);
});

Given(/^I wait (.*) second-s$/, (sec) => {
  cy.wait(sec * 1000);
});

When('I reload the current page', () => {
  cy.log('Refreshing browser ..');
  cy.wait(Cypress.env('wait1'));
  cy.reload();
});

When(/^I open '(.*)' (menu item|sub-menu item)$/, (menuItem, spec) => {
  const waitTime = Cypress.env('wait2');
  if (spec === 'menu item') {
    SideNav[menuItem.toLowerCase()].click().wait(waitTime);
  } else if (spec === 'sub-menu item') {
    SideNav.getSubMenuItem(menuItem).click().wait(waitTime);
  }
  let cmp = getFromFactory(menuItem);
  return cmp['identifier'];
});

When(
  /^I (click|force-click|click-wait|wait-click) on the (.*) element on the '(.*)' page$/,
  (x, el, page, t = 500) => {
    let force = { force: false };

    if (x === 'click-wait') {
      t = Cypress.env('waitShort');
    } else if (x === 'force-click') {
      force.force = true;
    } else if (x === 'wait-click') {
      cy.wait(Cypress.env('waitShort'));
    }

    page = page.toLowerCase();
    let pg = getFromFactory(page);
    cy.log('Click: ' + el);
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
    cy.log('Set txt: ' + txt);
    return pg[el].click().clear().type(txt).wait(t);
  }
);

When(/^I select '(.*)' tab on the '(.*)' page$/, (tab, page) => {
  let pg = getFromFactory(page);
  cy.log('Select tab: ' + tab);
  return pg.selectTab(tab);
});

When(
  /^I (enable|disable) (.*) switch in the '(.*)' page$/,
  (action, el, page) => {
    let pg = getFromFactory(page);

    if (action === 'enable') {
      pg[el].check({ force: true }).wait(Cypress.env('wait1'));
    } else if (action === 'disable') {
      pg[el].uncheck({ force: true }).wait(Cypress.env('wait1'));
    }
  }
);

When(
  /^I select '(.*)' option for '(.*)' in the '(.*)' page$/,
  (option, id, page) => {
    option = unwrap(option);
    let pg = getFromFactory(page);
    cy.log('Select option: ' + option);
    return pg.selectOption(option, id);
  }
);

Then(
  /^I check that (.*) element with '(.*)' text is (displayed|not displayed) in the '(.*)' page$/,
  (el, txt, c, page) => {
    let pg = getFromFactory(page);
    if (c === 'displayed') {
      pg[el].contains(replace(txt)).should('exist');
    } else if (c === 'not displayed') {
      pg[el].contains(replace(txt)).should('not.exist');
    }
  }
);

When(
  /^I click on '(.*)' actionMenu button in the '(.*)' page$/,
  (accname, page) => {
    accname = unwrap(accname);
    let pg = getFromFactory(page);
    cy.log('Clicking action menu for: ' + accname);
    return pg
      .actionMenu(accname)
      .should('be.visible')
      .click()
      .wait(Cypress.env('wait1'));
  }
);
*/