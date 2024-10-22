import { Then } from '@badeball/cypress-cucumber-preprocessor';
import { getFromFactory } from './ui/pages/construct/ide.factory';
import { unwrap, unwrapTable } from '../../../common/helper';
import _ from 'underscore';

//#region Table
Then(
  /^I verify that (.*) table on the '(.*)' page contains$/,
  (tbl, location, data) => {
    let expected = data.hashes();
    expected = unwrapTable(expected);

    let expectedHeaders = Object.keys(expected[0]);
    let page = getFromFactory(location);

    return page[tbl].getHeadersStd(expectedHeaders).then((th) => {
      return page[tbl].getTableDataStd(th).then((actual) => {
        _.each(expected, (item) => {
          expect(JSON.stringify(actual)).to.contain(JSON.stringify(item));
        });
      });
    });
  }
);

Then(
  /^I verify that '(.*)' std table on the '(.*)' page does not contain$/,
  (tbl, location, data) => {
    let expected = data.hashes();
    expected = unwrapTable(expected);

    let expectedHeaders = Object.keys(expected[0]);
    let page = getFromFactory(location);

    return page[tbl].getHeadersStd(expectedHeaders).then((th) => {
      return page[tbl].getTableDataStd(th).then((actual) => {
        _.each(expected, (item) => {
          expect(JSON.stringify(actual)).not.to.contain(JSON.stringify(item));
        });
      });
    });
  }
);

//#endregion

Then(
  /^I check that (.*) element (exists|does not exist) on the '(.*)' page$/,
  (el, action, page) => {
    let pg = getFromFactory(page);
    if (action === 'exists') {
      pg[el].should('exist');
    } else if (action === 'does not exist') {
      pg[el].should('not.exist');
    }
  }
);

Then(
  /^I check that (.*) element is (enabled|disabled) on the '(.*)' page$/,
  (el, action, page) => {
    let pg = getFromFactory(page);
    if (action === 'enabled') {
      pg[el].should('be.enabled');
    } else if (action === 'disabled') {
      pg[el].should('be.disabled');
    }
  }
);

Then(
  /^I check that (.*) element with '(.*)' text is (displayed|not displayed) on the '(.*)' page$/,
  (el, txt, c, page) => {
    let pg = getFromFactory(page);
    txt = unwrap(txt);
    if (c === 'displayed') {
      pg[el].contains(txt).should('exist');
    } else if (c === 'not displayed') {
      pg[el].contains(txt).should('not.exist');
    }
  }
);

Then(
  /^I check that (.*) element value (contains|does not contain) '(.*)' text on the '(.*)' page$/,
  (el, c, txt, page) => {
    let pg = getFromFactory(page);
    txt = unwrap(txt);
    if (c === 'contains') {
      pg[el].invoke('val').then((txtVal) => {
        expect(
          txtVal.includes(txt),
          `Element value does not include substring '${txt}'`
        ).to.equal(true);
      });
    } else if (c === 'does not contain') {
      pg[el].invoke('val').then((txtVal) => {
        expect(
          txtVal.includes(txt),
          `Element value does include substring '${txt}'`
        ).to.equal(false);
      });
    }
  }
);

Then(/^I fail this test case$/, () =>
  assert(true === false, 'Test case failed on purpose')
);
