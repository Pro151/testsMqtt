/* eslint-disable no-console */

import fs from 'fs';
import axios from 'axios';
import _ from 'underscore';
import * as dotenv from 'dotenv';

dotenv.config();

let parse;
try {
  const csvParse = require('csv-parse/sync');
  parse = csvParse.parse;
  console.log('csv-parse loaded successfully');
  console.log('csv-parse version:', require('csv-parse/package.json').version);
} catch (err) {
  console.error('Failed to load csv-parse:', err.message);
  parse = null;
}

const mochaReportPath = './reports/results.json';
const cypressReportPath = './reports/cy.custom.json';
const inflightReportPath = './reports/inflight-report.csv';

const getMessageFields = () => {
  const commit = process.env.UPSTREAM_COMMIT || [];
  const commitShort = commit.slice(0, 8);
  const commitsUrl =
    'https://gitlabinternal.litmusloop.com/tahoe/tahoe-mqtt/-/commit/';
  const commitUrl = commitsUrl + commit;
  const gitlabUrl =
    'https://gitlabinternal.litmusloop.com/tahoe/tahoe-tests/-/';
  const jobUrl = gitlabUrl + 'jobs/' + `${process.env.CI_JOB_ID || undefined}`;
  const pipelineUrl =
    gitlabUrl + 'pipelines/' + `${process.env.CI_PIPELINE_ID || undefined}`;
  const refB = process.env.TYPE === 'tag' ? 'Tag:' : 'Branch:';
  return [
    {
      title: 'Environment',
      value:
        `${refB} \`${
          process.env.UPSTREAM_REF || 'N/A'
        }\` | Commit: \`${commitShort}\`` +
        '\n' +
        `Message: _${process.env.UPSTREAM_MSG}_`
    },
    {
      title: 'Reference:',
      value: commitUrl
    },
    {
      title: 'Pipeline test report:',
      value: `${pipelineUrl}/test_report`
    },
    {
      title: 'Job:',
      value: jobUrl
    }
  ];
};

const getMessageContent = (
  total,
  passes,
  failures,
  pending,
  fields,
  failedTests
) => {
  const title =
    process.env.CYPRESS === 'yes'
      ? 'Gitlab test run | Cypress'
      : 'Gitlab test run | Testcontainers';
  const executionMark = failures === 0 ? ':+1:' : ':-1:';
  const mainPart =
    `Test summary: ${'\xa0'.repeat(10)}` +
    `Total: ${total} ${'\xa0'.repeat(4)}` +
    `Passed: ${passes} ${'\xa0'.repeat(4)}` +
    `Failed: ${failures} ${'\xa0'.repeat(4)}` +
    `Skipped: ${pending} ${'\xa0'.repeat(4)}` +
    '\n';

  if (failedTests.length !== 0) {
    failedTests = _.map(failedTests, (f) => {
      return f.title;
    });
  }

  const text =
    failedTests.length === 0
      ? mainPart
      : mainPart + `Failures:` + '\n' + `\`\`\`${failedTests.join('\n')}\`\`\``;

  return {
    attachments: [
      {
        fallback: 'Litmus UNS Integration/Cypress UI tests slack report',
        pretext: `Litmus UNS test results ${executionMark}`,
        title: title,
        text: text,
        fields: fields,
        color: failures === 0 ? 'good' : 'danger'
      }
    ]
  };
};

const getResults = async (path) => {
  const reportPath = path;
  try {
    const data = await fs.promises.readFile(reportPath, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error('Error reading results file:', error);
    throw error;
  }
};

const reportSend = async (reportPath = undefined, staticEnv = false) => {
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
        value: process.env.TEST_URL || undefined
      };
      if (reportPath.includes('cy.custom.json')) {
        fields.splice(1, 1);
      }
    } else {
      fields = getMessageFields();
    }
    const data = getMessageContent(
      total,
      passes,
      failures,
      pending,
      fields,
      failedTests
    );
    const url = process.env.SLACK_WEBHOOK || 'N/A';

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
  const gitlabUrl =
    'https://gitlabinternal.litmusloop.com/tahoe/tahoe-tests/-/';
  const jobUrl = gitlabUrl + 'jobs/' + `${process.env.CI_JOB_ID || undefined}`;

  const info =
    `Host:${'\xa0'.repeat(13)} \`${process.env.HOST}\`` +
    '\n' +
    `Test user:${'\xa0'.repeat(6)} \`${process.env.USERNAME}\`` +
    '\n' +
    `# of msgs:${'\xa0'.repeat(5)} \`${process.env.MSGS}\`` +
    '\n' +
    `# of clients:${'\xa0'.repeat(3)} \`${process.env.CLIENTS}\`` +
    '\n' +
    `QoS:${'\xa0'.repeat(14)} \`${process.env.QOS}\`` +
    '\n';
  const logContent = await readLogFile();

  try {
    const data = {
      attachments: [
        {
          fallback: 'MQTT stress test with mqtt-stresser',
          pretext: 'Litmus UNS performance test results',
          title: 'Gitlab test run with mqtt-stresser',
          text: info + `\`\`\`${logContent}\`\`\``,
          fields: [
            {
              title: 'Job:',
              value: jobUrl
            }
          ],
          color: 'warning'
        }
      ]
    };
    const url = process.env.SLACK_WEBHOOK || 'N/A';

    return axios.post(url, data);
  } catch (error) {
    console.error('Error sending test results:', error);
    throw error;
  }
};

const mqttInflightSend = async (receivedMap = new Map(), totalMessages = 0, numSubs = 0) => {
  const gitlabUrl = 'https://gitlabinternal.litmusloop.com/tahoe/tahoe-tests/-/';
  const jobUrl = gitlabUrl + 'jobs/' + `${process.env.CI_JOB_ID || undefined}`;

  // Log environment variables for debugging
  console.log('Environment Variables:', {
    MQTT_INFLIGHT_BROKER: process.env.MQTT_INFLIGHT_BROKER,
    MQTT_INFLIGHT_TOPIC: process.env.MQTT_INFLIGHT_TOPIC,
    MQTT_INFLIGHT_USERNAME: process.env.MQTT_INFLIGHT_USERNAME,
    MQTT_INFLIGHT_SESSION_EXPIRY: process.env.MQTT_INFLIGHT_SESSION_EXPIRY,
    MQTT_INFLIGHT_NUM_PUBLISHERS: process.env.MQTT_INFLIGHT_NUM_PUBLISHERS,
    MQTT_INFLIGHT_SUBS: process.env.MQTT_INFLIGHT_SUBS,
    MQTT_INFLIGHT_MAX_INFLIGHT: process.env.MQTT_INFLIGHT_MAX_INFLIGHT,
    MQTT_INFLIGHT_QOS: process.env.MQTT_INFLIGHT_QOS,
    MQTT_INFLIGHT_NUM_MESSAGES: process.env.MQTT_INFLIGHT_NUM_MESSAGES,
    MQTT_INFLIGHT_STORE_QOS0: process.env.MQTT_INFLIGHT_STORE_QOS0
  });

  // Validate and calculate inputs
  const numPublishers = parseInt(process.env.MQTT_INFLIGHT_NUM_PUBLISHERS, 10) || 1;
  const numMessages = parseInt(process.env.MQTT_INFLIGHT_NUM_MESSAGES, 10) || 20;
  totalMessages = numPublishers * numMessages || totalMessages;
  numSubs = parseInt(process.env.MQTT_INFLIGHT_SUBS, 10) || numSubs || 30;

  // Try to read and parse CSV report
  let csvError = null;
  if (parse) {
    try {
      console.log('Checking for CSV file:', inflightReportPath);
      if (!fs.existsSync(inflightReportPath)) {
        throw new Error('CSV file not found');
      }
      const csvContent = fs.readFileSync(inflightReportPath, 'utf8');
      console.log('Raw CSV content:', csvContent.slice(0, 500), '...');
      const records = parse(csvContent, { columns: true, skip_empty_lines: true });// eslint-disable-line camelcase
      console.log('Parsed CSV Records:', records.length);

      // Build receivedMap from CSV
      for (const record of records) {
        Object.keys(record).forEach((key) => {
          if (key.startsWith('Received by subscriber-')) {
            const subId = key.replace('Received by ', '');
            if (!receivedMap.has(subId)) {
              receivedMap.set(subId, new Set());
            }
            if (record[key] !== 'Not Received' && record[key]) {
              receivedMap.get(subId).add(record['Sent Message']);
            }
          }
        });
      }
      console.log('Populated receivedMap:', {
        keys: Array.from(receivedMap.keys()),
        sizes: Array.from(receivedMap.entries()).map(([k, v]) => ({ [k]: v.size }))
      });
    } catch (err) {
      console.warn('Failed to read or parse CSV report:', err.message);
      csvError = err.message;
    }
  } else {
    console.warn('csv-parse not available, skipping CSV parsing');
    csvError = 'csv-parse module not loaded';
  }

  // Fallback if receivedMap is empty
  if (!receivedMap.size) {
    console.warn('Empty receivedMap: Simulating placeholder data');
    for (let i = 1; i <= numSubs; i++) {
      receivedMap.set(`subscriber-${i}`, new Set());
    }
  }

  // Debug log inputs
  console.log('mqttInflightSend Inputs:', {
    totalMessages,
    numSubs,
    receivedMapKeys: Array.from(receivedMap.keys()),
    receivedMapSize: receivedMap.size
  });

  // Test configuration
  const testConfig =
    `Broker: ${process.env.MQTT_INFLIGHT_BROKER || 'N/A'}\n` +
    `Topic: ${process.env.MQTT_INFLIGHT_TOPIC || 'N/A'}\n` +
    `Username: ${process.env.MQTT_INFLIGHT_USERNAME || 'none'}\n` +
    `Session Expiry Interval: ${process.env.MQTT_INFLIGHT_SESSION_EXPIRY || 'N/A'} seconds\n` +
    `Number of Publishers: ${numPublishers}\n` +
    `Number of Subscribers: ${numSubs}\n` +
    `Max Inflight: ${process.env.MQTT_INFLIGHT_MAX_INFLIGHT || 'N/A'}\n` +
    `QoS: ${process.env.MQTT_INFLIGHT_QOS || 'N/A'}\n` +
    `Messages per Publisher: ${numMessages}\n` +
    `Store QoS 0: ${process.env.MQTT_INFLIGHT_STORE_QOS0 || 'N/A'}\n` +
    `Persistent Session: Enabled (clean: false)\n`;

  // Generate summary
  let summary = '===== MQTT INFLIGHT TEST SUMMARY =====\n';
  summary += `Test Configuration:\n${testConfig}\n`;
  summary += `Total Messages Sent: ${totalMessages}\n`;
  summary += `Number of Subscribers: ${numSubs}\n`;
  summary += `Expected Messages per Subscriber: ${totalMessages}\n`;
  summary += `Total Expected Received Messages: ${totalMessages * numSubs}\n\n`;

  let hasFailures = false;
  let passed = 0;
  let failed = 0;
  let totalReceived = 0;

  for (let i = 1; i <= numSubs; i++) {
    const clientId = `subscriber-${i}`;
    const receivedSet = receivedMap.get(clientId) || new Set();
    const countReceived = receivedSet.size;
    totalReceived += countReceived;
    const missingCount = totalMessages - countReceived;
    const status = missingCount === 0 ? 'PASS' : 'FAIL';

    if (status === 'FAIL') {
      hasFailures = true;
      failed++;
    } else {
      passed++;
    }

    summary += `Subscriber ${clientId}\n`;
    summary += `  • Received: ${countReceived}/${totalMessages}\n`;
    summary += `  • Missing: ${missingCount}\n`;
    summary += `  • Status: ${status}\n\n`;
  }

  summary += `Total Messages Received: ${totalReceived}\n`;
  summary += `Passed Subscribers: ${passed}\n`;
  summary += `Failed Subscribers: ${failed}\n`;
  if (csvError || !receivedMap.size) {
    summary += `Note: Results may be incomplete due to CSV parsing issue (${csvError || 'empty receivedMap'}). Check job logs for details.\n`;
  }
  const overallStatus = hasFailures
    ? '===== FINAL OUTCOME: ONE OR MORE SUBSCRIBERS FAILED ====='
    : '===== FINAL OUTCOME: ALL SUBSCRIBERS PASSED =====';
  summary = `${overallStatus}\n${summary}`;
  summary += '====================================\n';

  const executionMark = hasFailures ? ':-1:' : ':+1:';

  // Construct Slack message
  const slackMessage = {
    attachments: [
      {
        fallback: 'MQTT Inflight Summary Report',
        pretext: `Litmus UNS MQTT Inflight Summary ${executionMark}`,
        title: 'Gitlab Test Run | MQTT Inflight',
        text: `\`\`\`\n${summary}\n\`\`\``,
        fields: [
          {
            title: 'Job URL',
            value: jobUrl
          }
        ],
        color: hasFailures ? 'danger' : 'good'
      }
    ]
  };

  // Check Slack webhook
  const slackWebhook = process.env.SLACK_WEBHOOK || 'N/A';
  if (slackWebhook === 'N/A') {
    console.error('Invalid or missing SLACK_WEBHOOK environment variable');
    throw new Error('Missing SLACK_WEBHOOK');
  }

  // Send Slack notification
  try {
    await axios.post(slackWebhook, slackMessage);
    console.log('Slack report sent successfully');
  } catch (err) {
    console.error('Failed to send Slack message:', err.message, err.response?.data || '');
    throw err;
  }
};

const args = process.argv.slice(2);

if (args[0] === '--projectRoot') {
  // Do nothing
} else {
  try {
    if (args.length !== 1) {
      throw new Error(
        "Please provide exactly 1 argument: 'cypress', 'testcontainers', 'mqtt-stresser', or 'mqtt-inflight'"
      );
    }

    const action = args[0].toLowerCase();
    if (action === 'cypress') {
      reportSend(cypressReportPath, true);
    } else if (action === 'testcontainers') {
      reportSend(mochaReportPath);
    } else if (action === 'testcontainers-static') {
      reportSend(mochaReportPath, true);
    } else if (action === 'mqtt-stresser') {
      stresserSend();
    } else if (action === 'mqtt-inflight') {
      const totalMessages =
        parseInt(process.env.MQTT_INFLIGHT_NUM_PUBLISHERS, 10) * parseInt(process.env.MQTT_INFLIGHT_NUM_MESSAGES, 10) || 20;
      const numSubs = parseInt(process.env.MQTT_INFLIGHT_SUBS, 10) || 30;
      const receivedMap = new Map();
      mqttInflightSend(receivedMap, totalMessages, numSubs);
    } else {
      throw new Error(
        "Only 'cypress', 'testcontainers', 'mqtt-stresser', or 'mqtt-inflight' options are allowed."
      );
    }
  } catch (error) {
    console.error('Error:', error.message);
  }
}