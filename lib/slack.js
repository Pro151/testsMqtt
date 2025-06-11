/* eslint-disable no-console */
/* eslint-disable-next-line no-unused-vars */
import fs from 'fs';
import axios from 'axios';
import _ from 'underscore';
import * as dotenv from 'dotenv';
dotenv.config();

const mochaReportPath = './reports/results.json';
const cypressReportPath = './reports/cy.custom.json';

const getMessageFields = () => {
  const commit = process.env.UPSTREAM_COMMIT || '';
  const commitShort = commit.slice(0, 8);
  const commitsUrl = 'https://gitlabinternal.litmusloop.com/tahoe/tahoe-mqtt/-/commit/';
  const commitUrl = commitsUrl + commit;
  const gitlabUrl = 'https://gitlabinternal.litmusloop.com/tahoe/tahoe-tests/-/';
  const jobUrl = gitlabUrl + 'jobs/' + (process.env.CI_JOB_ID || '');
  const pipelineUrl = gitlabUrl + 'pipelines/' + (process.env.CI_PIPELINE_ID || '');
  const refB = process.env.TYPE === 'tag' ? 'Tag:' : 'Branch:';

  return [
    {
      title: 'Environment',
      value: `${refB} \`${process.env.UPSTREAM_REF || 'N/A'}\` | Commit: \`${commitShort}\`\nMessage: ${process.env.UPSTREAMMSG}_`
    },
    { title: 'Reference:', value: commitUrl },
    { title: 'Pipeline test report:', value: `${pipelineUrl}/test_report` },
    { title: 'Job:', value: jobUrl }
  ];
};

const getMessageContent = (total, passes, failures, pending, fields, failedTests) => {
  const title = process.env.CYPRESS === 'yes'
    ? 'Gitlab test run | Cypress'
    : 'Gitlab test run | Testcontainers';

  const executionMark = failures === 0 ? ':+1:' : ':-1:';

  const mainPart =
    `Test summary: ${'\xa0'.repeat(10)}` +
    `Total: ${total} ${'\xa0'.repeat(4)}` +
    `Passed: ${passes} ${'\xa0'.repeat(4)}` +
    `Failed: ${failures} ${'\xa0'.repeat(4)}` +
    `Skipped: ${pending}\n`;

  let failureList = '';

  if (failedTests && failedTests.length !== 0) {
    failureList = _.map(failedTests, f => f.title).join('\n');
  }

  const text = failureList ? mainPart + 'Failures:\n```' + failureList + '```' : mainPart;

  return {
    attachments: [{
      fallback: 'Litmus test report',
      pretext: `Litmus UNS test results ${executionMark}`,
      title: title,
      text: text,
      fields,
      color: failures === 0 ? 'good' : 'danger'
    }]
  };
};

const getResults = async (path) => {
  try {
    const data = await fs.promises.readFile(path, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error('Error reading results file:', error);
    throw error;
  }
};

const reportSend = async (reportPath, staticEnv = false) => {
  try {
    const results = await getResults(reportPath);
    const { tests: total, passes, failures, pending } = results.stats;
    const failedTests = results.failures;

    let fields;
    if (staticEnv) {
      fields = getMessageFields();
      fields.shift();
      fields[0] = {
        title: 'Environment URL:',
        value: process.env.TEST_URL || 'N/A'
      };
      if (reportPath.includes('cy.custom.json')) {
        fields.splice(1, 1); // remove Reference field if Cypress
      }
    } else {
      fields = getMessageFields();
    }

    const data = getMessageContent(total, passes, failures, pending, fields, failedTests);
    const url = process.env.SLACK_WEBHOOK;
    return axios.post(url, data);
  } catch (error) {
    console.error('Error sending test results:', error);
    throw error;
  }
};

const readLogFile = async () => {
  const logPath = './reports/stress.log';
  try {
    return fs.promises.readFile(logPath, 'utf8');
  } catch (error) {
    console.error('Error reading log file:', error);
    throw error;
  }
};

const stresserSend = async () => {
  const gitlabUrl = 'https://gitlabinternal.litmusloop.com/tahoe/tahoe-tests/-/';
  const jobUrl = gitlabUrl + 'jobs/' + (process.env.CI_JOB_ID || '');

  const info =
    `Host:            \`${process.env.HOST}\`\n` +
    `Test user:       \`${process.env.USERNAME}\`\n` +
    `# of msgs:       \`${process.env.MSGS}\`\n` +
    `# of clients:    \`${process.env.CLIENTS}\`\n` +
    `QoS:             \`${process.env.QOS}\`\n`;

  const logContent = await readLogFile();

  const data = {
    attachments: [{
      fallback: 'MQTT stress test with mqtt-stresser',
      pretext: 'Litmus UNS performance test results',
      title: 'Gitlab test run with mqtt-stresser',
      text: info + '```' + logContent + '```',
      fields: [{ title: 'Job:', value: jobUrl }],
      color: 'warning'
    }]
  };

  const url = process.env.SLACK_WEBHOOK;
  return axios.post(url, data);
};

// 🚀 ENHANCED: MQTT Inflight Send with Slack Block Kit
const mqttInflightSend = async (receivedMap = new Map(), totalMessages = 0, numSubs = 0) => {
  const gitlabUrl = 'https://gitlabinternal.litmusloop.com/tahoe/tahoe-tests/-/';
  const jobUrl = `${gitlabUrl}jobs/${process.env.CI_JOB_ID || 'N/A'}`;
  const pipelineUrl = `${gitlabUrl}pipelines/${process.env.CI_PIPELINE_ID || 'N/A'}`;
  const commitHash = process.env.UPSTREAM_COMMIT || '';
  const commitShort = commitHash.slice(0, 8);
  const commitUrl = `https://gitlabinternal.litmusloop.com/tahoe/tahoe-mqtt/-/commit/${commitHash}`;
  const envRef = process.env.UPSTREAM_REF || 'main';

  totalMessages = parseInt(totalMessages, 10) || 0;
  numSubs = parseInt(numSubs, 10) || 0;

  if (
    typeof receivedMap.get !== 'function' ||
    !(receivedMap instanceof Map)
  ) {
    console.warn('Invalid receivedMap passed to mqttInflightSend.');
    receivedMap = new Map();
  }

  let hasFailures = false;
  let failed = 0;
  let passed = 0;
  let detailText = '';

  for (let i = 0; i < numSubs; i++) {
    const sub = `sub-${i}`;
    const messages = receivedMap.get(sub) || new Set();
    const received = messages.size;
    const missing = totalMessages - received;
    const status = missing === 0 ? '✅' : '❌';
    detailText += `${status} *${sub}* — Received \`${received}/${totalMessages}\`, Missing \`${missing}\`\n`;

    if (missing === 0) {
      passed++;
    } else {
      hasFailures = true;
      failed++;
    }
  }

  const finalVerdict = hasFailures
    ? '*FINAL STATUS:* ❌ One or more subscribers failed'
    : '*FINAL STATUS:* ✅ All subscribers passed';

  const blocks = [
    {
      type: 'section',
      text: { type: 'mrkdwn', text: `*MQTT Inflight Test Summary* ${hasFailures ? '❗' : '✅'}` }
    },
    {
      type: 'section',
      fields: [
        { type: 'mrkdwn', text: `*Messages Sent:*\n${totalMessages}` },
        { type: 'mrkdwn', text: `*Subscribers:*\n${numSubs}` },
        { type: 'mrkdwn', text: `*Passed:*\n${passed}` },
        { type: 'mrkdwn', text: `*Failed:*\n${failed}` }
      ]
    },
    { type: 'divider' },
    {
      type: 'section',
      text: { type: 'mrkdwn', text: '*Subscriber Details:*\n' + detailText }
    },
    { type: 'divider' },
    {
      type: 'context',
      elements: [
        {
          type: 'mrkdwn',
          text: `*Branch:* \`${envRef}\` | *Commit:* <${commitUrl}|\`${commitShort}\`>`
        }
      ]
    },
    {
      type: 'actions',
      elements: [
        { type: 'button', text: { type: 'plain_text', text: '🔍 View Job' }, url: jobUrl },
        { type: 'button', text: { type: 'plain_text', text: '📊 Pipeline Report' }, url: `${pipelineUrl}/test_report` }
      ]
    },
    {
      type: 'section',
      text: { type: 'mrkdwn', text: `${finalVerdict}` }
    }
  ];

  const payload = { blocks };

  const url = process.env.SLACK_WEBHOOK;
  try {
    await axios.post(url, payload);
    console.log('✅ Slack MQTT inflight report sent successfully');
  } catch (err) {
    console.error('❌ Failed to send Slack message:', err.message);
  }
};

// ⏱ Runner
const args = process.argv.slice(2);

(async () => {
  try {
    if (args[0] === '--projectRoot') return;

    if (args.length !== 1) {
      throw new Error("Please provide one argument: 'cypress', 'testcontainers', 'mqtt-stresser', or 'mqtt-inflight'");
    }

    const action = args[0].toLowerCase();

    switch (action) {
      case 'cypress':
        await reportSend(cypressReportPath, true);
        break;
      case 'testcontainers':
        await reportSend(mochaReportPath);
        break;
      case 'testcontainers-static':
        await reportSend(mochaReportPath, true);
        break;
      case 'mqtt-stresser':
        await stresserSend();
        break;
      case 'mqtt-inflight':
        console.warn('\n⚠️  mqtt-inflight needs receivedMap, totalMessages, numSubs - skipping auto call in CLI.');
        break;
      default:
        throw new Error("Invalid argument. Use: 'cypress', 'testcontainers', 'mqtt-stresser', or 'mqtt-inflight'");
    }
  } catch (err) {
    console.error('Error:', err.message);
  }
})();

export default mqttInflightSend;