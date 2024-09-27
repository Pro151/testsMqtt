// Copyright (c) Litmus Automation Inc.
/* eslint-disable camelcase */
import TestrailApiClient from 'testrail-api';
import { halt } from '../common/helper.js';
import * as dotenv from 'dotenv';
import log from './log.js';

dotenv.config();

const config = {
  host: 'https://litmusqa.testrail.io',
  user: process.env.TESTRAIL_USERNAME,
  password: process.env.TESTRAIL_API_KEY
};
const status = {
  passed: 1,
  blocked: 2,
  ignored: 3,
  pending: 4,
  retest: 4,
  failed: 5
};
const testrailProjectID = 10; // Industrial Data Engine

export class TestrailUNS {
  constructor() {
    this.enabled = process.env.REPORT_TO_TESTRAIL === 'true' ? true : false;
    this.closeRun = process.env.TESTRAIL_CLOSE_RUN === 'true' ? true : false;
    this.testType = process.env.CYPRESS === 'true' ? 'UI' : 'API';
    this.runName = `Litmus UNS ${process.env.VERSION || ''} [${
      this.testType
    }] test run - ${new Date().toLocaleString()}`;
    this.wait = halt;
    this.client = new TestrailApiClient(config);
    this.runID = '';
    this.runURL = '';
    this.testCases = [];
    this.testCaseResults = [];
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

  collectResults(tests) {
    for (const test of tests) {
      let tTitle = test.title[1];
      let comment = test.displayError || 'N/A';

      const testId = tTitle.split('#')[1];
      if (testId.startsWith('C')) {
        let id = testId.substring(1);
        this.testCases.push(Number(id));
        this.testCaseResults.push({
          case_id: Number(id),
          status_id: status[test.state],
          comment: comment
        });
      }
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
        name: this.runName,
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

  async #updateTestRunCypress() {
    return this.client
      .updateRun(this.runID, {
        case_ids: this.testCases
      })
      .catch((err) => {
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

  async addResultsForTestCasesCypress() {
    await this.#updateTestRunCypress();
    return this.client
      .addResultsForCases(this.runID, this.testCaseResults)
      .catch((err) => {
        log.error(err.message);
      });
  }

  async #closeTestRun() {
    return this.client.closeRun(this.runID).catch((err) => {
      log.error(err.message);
    });
  }
}
