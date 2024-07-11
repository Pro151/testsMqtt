/* eslint-disable camelcase */
import Testrail from 'testrail-api';
import { halt } from '../../src/pages/construct/helper.js';
import log from '../lib/log.js';

const config = {
  host: 'https://litmusqa.testrail.io',
  user: process.env.TESTRAIL_USERNAME,
  password: process.env.TESTRAIL_API_KEY
};
const status = {
  passed: 1,
  blocked: 2,
  ignored: 3,
  retest: 4,
  failed: 5
};
const testrailProjectID = 10; // Industrial Data Engine
const runName = `Litmus UNS [API] test run - ${new Date().toLocaleString()}`;

export class TestrailUNS {
  constructor() {
    this.enabled = process.env.MOCHA_TO_TESTRAIL === 'true' ? true : false;
    this.wait = halt;
    this.client = new Testrail(config);
    this.runID = '';
    this.runURL = '';
    this.testCases = [];
  }

  async init() {
    if (this.enabled) {
      let run = await this.#createTestRun();
      this.runID = run.id;
      this.runURL = run.url;
    }
  }

  saveResult(test) {
    if (this.enabled) {
      this.testCases.push({
        id: Number(test.title.split('#')[1].substring(1)),
        name: test.title,
        status: status[test.state],
        error: test.state === 'failed' ? String(test.err) : ''
      });
    }
  }

  async report(all = false) {
    if (this.enabled) {
      await this.#updateTestRun(all);
      await this.wait(2);
      return this.#addResultsForTestCases();
    }
  }

  async #createTestRun() {
    let run = await this.client
      .addRun(testrailProjectID, {
        name: runName,
        description: 'Test run created via Testrail API',
        include_all: false,
        case_ids: []
      })
      .catch((err) => {
        log.error(err.message);
      });

    return {
      id: run.body['id'],
      url: run.body['url']
    };
  }

  async #updateTestRun(include_all) {
    let allIDs = this.testCases.map((t) => t.id);

    const include = {
      include_all: include_all
    };
    if (!include_all) {
      include.case_ids = allIDs;
    }

    return this.client.updateRun(this.runID, include).catch((err) => {
      log.error(err.message);
    });
  }

  async #addResultsForTestCases() {
    const allResults = this.testCases
      .map((t) => ({
        case_id: t.id,
        status_id: t.status,
        comment: t.error
      }))
      .filter((r) => r.status_id !== 3);
    log.debug(allResults);

    return this.client
      .addResultsForCases(this.runID, allResults)
      .catch((err) => {
        log.error(err.message);
      });
  }

  async #closeTestRun() {
    return this.client.closeRun(this.runID);
  }
}
