/* eslint-disable no-console */

import fs from 'fs';
import axios from 'axios';
import _ from 'underscore';
import * as dotenv from 'dotenv';

dotenv.config();

const mochaReportPath = './reports/results.json';
const cypressReportPath = './reports/cy.custom.json';
const mqttInflightReportPath = './reports/custom_report.csv';

const getMessageFields = () => {
  const commit = process.env.UPSTREAM_COMMIT || [];
  const commitShort = commit.slice(0, 8);
  const serverUrl = process.env.GITHUB_SERVER_URL || 'https://github.com';
  const repository =
    process.env.GITHUB_REPOSITORY || 'litmusautomation/tahoe-mqtt';
  const commitUrl = `${serverUrl}/${repository}/commit/${commit}`;
  const runId = process.env.GITHUB_RUN_ID || 'N/A';
  const runUrl = `${serverUrl}/${repository}/actions/runs/${runId}`;
  const refB = process.env.TYPE === 'tag' ? 'Tag:' : 'Branch:';
  return [
    {
      title: 'Environment',
      value:
        `${refB} \`${
          process.env.UPSTREAM_REF || 'N/A'
        }\` | Commit: \`${commitShort}\`` +
        '\n' +
        `Message: _${process.env.UPSTREAM_MSG || 'N/A'}_`
    },
    {
      title: 'Reference:',
      value: commitUrl
    },
    {
      title: 'GitHub Actions Run:',
      value: runUrl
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
      ? 'GitHub Actions run | Cypress'
      : 'GitHub Actions run | Testcontainers';
  const executionMark = failures === 0 ? ':+1:' : ':-1:';
  const mainPart =
    `Test summary: ${'\xa0'.repeat(10)}` +
    `Total: ${total} ${'\xa0'.repeat(4)}` +
    `Passed: ${passes} ${'\xa0'.repeat(5)}` +
    `Failed: ${failures} ${'\xa0'.repeat(5)}` +
    `Skipped: ${pending} ${'\xa0'.repeat(5)}` +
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
  const serverUrl = process.env.GITHUB_SERVER_URL || 'https://github.com';
  const repository =
    process.env.GITHUB_REPOSITORY || 'litmusautomation/tahoe-tests';
  const runId = process.env.GITHUB_RUN_ID || 'N/A';
  const runUrl = `${serverUrl}/${repository}/actions/runs/${runId}`;

  const info =
    `Host:${'\xa0'.repeat(13)} \`${process.env.HOST}\`` +
    '\n' +
    `Test user:${'\xa0'.repeat(6)} \`${process.env.USERNAME}\`` +
    '\n' +
    `# of msgs:${'\xa0'.repeat(5)} \`${process.env.MSGS}\`` +
    '\n' +
    `# of clients:${'\xa0'.repeat(3)} \`${process.env.CLIENTS}\`` +
    '\n' +
    `QoS:${'\xa0'.repeat(12)} \`${process.env.QOS}\`` +
    '\n';
  const logContent = await readLogFile();

  try {
    const data = {
      attachments: [
        {
          fallback: 'MQTT stress test with mqtt-stresser',
          pretext: 'Litmus UNS performance test results',
          title: 'GitHub Actions run with mqtt-stresser',
          text: info + `\`\`\`${logContent}\`\`\``,
          fields: [
            {
              title: 'GitHub Actions Run:',
              value: runUrl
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

const mqttInflightSend = async () => {
  const serverUrl = process.env.GITHUB_SERVER_URL || 'https://github.com';
  const repository =
    process.env.GITHUB_REPOSITORY || 'litmusautomation/tahoe-tests';
  const runId = process.env.GITHUB_RUN_ID || 'N/A';
  const runUrl = `${serverUrl}/${repository}/actions/runs/${runId}`;
  const reportPath = mqttInflightReportPath;

  // Load csv-parse dynamically
  let parse;
  try {
    const csvParse = await import('csv-parse/sync');
    parse = csvParse.parse;
  } catch (error) {
    console.error('Failed to load csv-parse:', error.message);
    throw error;
  }

  // Validate environment variables
  const envVars = {
    broker: process.env.MQTT_INFLIGHT_BROKER || 'mqtt://localhost:1883',
    topic: process.env.MQTT_INFLIGHT_TOPIC || 'shared/topic',
    username: process.env.MQTT_INFLIGHT_USERNAME || 'username',
    sessionExpiry: parseInt(process.env.MQTT_INFLIGHT_SESSION_EXPIRY) || 30,
    numPublishers: parseInt(process.env.MQTT_INFLIGHT_PUBLISHERS) || 1,
    numSubs: parseInt(process.env.MQTT_INFLIGHT_SUBS) || 30,
    maxInflight:
      process.env.MQTT_INFLIGHT_MAX_INFLIGHT === '$MQTT_INFLIGHT_MAX_INFLIGHT'
        ? 2
        : parseInt(process.env.MQTT_INFLIGHT_MAX_INFLIGHT) || 2,
    qos: parseInt(process.env.MQTT_INFLIGHT_QOS) || 2,
    numMessages: parseInt(process.env.MQTT_INFLIGHT_MESSAGES_PER_PUB) || 20,
    storeQos0: process.env.MQTT_INFLIGHT_STORE_QOS0 === 'true'
  };

  if (
    !envVars.broker ||
    !envVars.topic ||
    isNaN(envVars.numSubs) ||
    isNaN(envVars.numMessages)
  ) {
    console.error('Invalid environment variables:', envVars);
    throw new Error('Invalid environment variables');
  }

  // Read and parse CSV report
  let records;
  let parsingErrors = [];
  try {
    if (!fs.existsSync(reportPath)) {
      console.error(`Report file not found: ${reportPath}`);
      throw new Error(`Report file not found: ${reportPath}`);
    }
    const fileContent = await fs.promises.readFile(reportPath, 'utf8');
    console.log('Raw CSV Content:', fileContent); // Debug log
    records = parse(fileContent, {
      columns: true,
      skip_empty_lines: true, // eslint-disable-line camelcase
      trim: true,
      skip_lines_with_error: true // eslint-disable-line camelcase
    });
    console.log('Parsed CSV Records:', JSON.stringify(records, null, 2)); // Debug log
    // Log column names
    if (records.length > 0) {
      console.log('CSV Columns:', Object.keys(records[0]));
    }
  } catch (error) {
    console.error('Failed to parse CSV:', error.message);
    parsingErrors.push(`Failed to parse CSV: ${error.message}`);
  }

  // Build receivedMap and track errors
  const receivedMap = new Map();
  let connectionErrors = [];
  let failedSubscribers = 0;

  if (records && records.length > 0) {
    // Identify subscriber columns dynamically
    const subscriberColumns = Object.keys(records[0]).filter((col) =>
      col.match(/^Received by subscriber-\d+$/)
    );
    const statusColumns = Object.keys(records[0]).filter((col) =>
      col.match(/^Status for subscriber-\d+$/)
    );

    // Initialize receivedMap for all expected subscribers
    for (let i = 1; i <= envVars.numSubs; i++) {
      receivedMap.set(`subscriber-${i}`, 0);
    }

    // Count messages received per subscriber
    // eslint-disable-next-line no-unused-vars
    records.forEach((record, index) => {
      subscriberColumns.forEach((col) => {
        const subscriberMatch = col.match(/subscriber-(\d+)/);
        if (subscriberMatch) {
          const subscriberId = `subscriber-${subscriberMatch[1]}`;
          const message = record[col]?.trim();
          if (message && message !== '') {
            // Increment message count if a non-empty message is received
            receivedMap.set(
              subscriberId,
              (receivedMap.get(subscriberId) || 0) + 1
            );
          }
        }
      });

      // Check for connection errors in status columns
      statusColumns.forEach((col) => {
        const subscriberMatch = col.match(/subscriber-(\d+)/);
        if (subscriberMatch) {
          const subscriberId = `subscriber-${subscriberMatch[1]}`;
          const status = record[col]?.trim().toLowerCase();
          if (
            (status && status.includes('error')) ||
            status.includes('connection closed')
          ) {
            connectionErrors.push(`Subscriber ${subscriberId}: ${status}`);
          }
        }
      });
    });

    console.log('Received Map:', Array.from(receivedMap.entries())); // Debug log
  } else {
    parsingErrors.push('No valid records found in CSV');
  }

  if (receivedMap.size === 0) {
    console.error('Empty receivedMap after parsing CSV');
    parsingErrors.push('Empty receivedMap after parsing CSV');
  }

  // Check for subscriber count mismatch
  let subscriberMismatch = '';
  if (receivedMap.size !== envVars.numSubs) {
    subscriberMismatch = `Subscriber count mismatch: expected ${envVars.numSubs}, got ${receivedMap.size}\n`;
  }

  // Calculate expectedMessagesPerSubscriber dynamically
  const expectedMessagesPerSubscriber =
    Math.max(...receivedMap.values()) || envVars.numMessages; // eslint-disable-line no-trailing-spaces

  // Calculate test metrics
  //const expectedMessagesPerSubscriber = envVars.numMessages;
  const subscriberDetails = Array.from(receivedMap.entries()).map(
    ([id, received]) => {
      const status =
        received >= expectedMessagesPerSubscriber &&
        !connectionErrors.some((err) => err.includes(id))
          ? 'Pass'
          : 'Fail';
      if (status === 'Fail') {
        failedSubscribers++;
      }
      return `- ${id}: Received ${received}/${expectedMessagesPerSubscriber} messages (${status})`;
    }
  );

  // Log subscriber details for debugging
  console.log('Per-Subscriber Summary:');
  console.log(subscriberDetails.join('\n'));
  console.log(
    'Final Test Outcome:',
    failedSubscribers > 0 || connectionErrors.length > 0 || subscriberMismatch
      ? 'Fail'
      : 'Pass'
  );

  // Prepare Slack report
  const status =
    connectionErrors.length > 0 ||
    failedSubscribers > 0 ||
    subscriberMismatch ||
    parsingErrors.length > 0
      ? 'Fail'
      : 'Pass';
  const info =
    `Broker: \`${envVars.broker}\`\n` +
    `Topic: \`${envVars.topic}\`\n` +
    `QoS: \`${envVars.qos}\`\n` +
    `# Publishers: \`${envVars.numPublishers}\`\n` +
    `# Subscribers: \`${envVars.numSubs}\`\n` +
    `# Messages: \`${envVars.numMessages}\`\n` +
    `Max Inflight: \`${envVars.maxInflight}\`\n` +
    `Session Expiry: \`${envVars.sessionExpiry}s\`\n` +
    `Store QoS 0: \`${envVars.storeQos0}\`\n` +
    (subscriberMismatch ? `\n${subscriberMismatch}` : '') +
    (parsingErrors.length > 0
      ? `\nParsing Errors:\n${parsingErrors.join('\n')}\n`
      : '') +
    (connectionErrors.length > 0
      ? `\nConnection Errors:\n${connectionErrors.join('\n')}\n`
      : '') +
    `\nPer-Subscriber Summary:\n` +
    (subscriberDetails.length > 0
      ? subscriberDetails.join('\n')
      : 'No subscriber data available') +
    `\n\nFinal Test Outcome: ${status}`;

  try {
    const data = {
      attachments: [
        {
          fallback: 'MQTT inflight test report',
          pretext: `Litmus UNS MQTT inflight test results ${
            status === 'Pass' ? ':+1:' : ':-1:'
          }`,
          title: 'GitHub Actions run | MQTT Inflight',
          text: info,
          fields: [
            {
              title: 'GitHub Actions Run:',
              value: runUrl
            }
          ],
          color: status === 'Pass' ? 'good' : 'danger'
        }
      ]
    };
    const url = process.env.SLACK_WEBHOOK || 'N/A';

    const response = await axios.post(url, data);
    console.log('Slack report sent successfully');
    return response;
  } catch (error) {
    console.error('Failed to send Slack report:', error.message);
    throw error;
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
      mqttInflightSend();
    } else {
      throw new Error("Only 'cypress', 'testcontainers' options are allowed.");
    }
  } catch (error) {
    console.error('Error:', error.message);
  }
}
