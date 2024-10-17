import { TestrailUNS } from '../../lib/testrail.js';
import { checkFirstLogin } from '../../src/integration/handlers/le.js';

import testConnection from './le.connection.spec.js';
import testPublishing from './le.msgs.spec.js';

describe('LE - UNS integration', function () {
  const testrail = new TestrailUNS();

  //#region configuration
  before(async function () {
    await testrail.init();
    return checkFirstLogin();
  });

  after(async function () {
    await testrail.report(false);
  });

  beforeEach(function () {});

  afterEach(function () {});
  //#endregion

  describe('Litmus UNS connector', function () {
    context('Connectivity', function () {
      before(function () {});

      afterEach(async function () {
        return testrail.saveResult(this.currentTest);
      });

      testConnection();
    });

    xcontext('Messaging', function () {
      before(async function () {});

      afterEach(async function () {
        return testrail.saveResult(this.currentTest);
      });

      testPublishing();
    });
  });
});
