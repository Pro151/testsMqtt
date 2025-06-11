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
  const commitsUrl =
    'https://gitlabinternal.litmusloop.com/tahoe/tahoe-mqtt/-/commit/';
  const commitUrl = commitsUrl + commit;
  const gitlabUrl =
    'https://gitlabinternal.litmusloop.com/tahoe/tahoe-tests/';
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
        `Message: _${process.env.UPSTREAM_MSG || 'N/A'}_`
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

const mqttInflightSend = async () => {
  const gitlabUrl =
    'https://gitlabinternal.litmusloop.com/tahoe/tahoe-tests/-/';
  const jobUrl = gitlabUrl + 'jobs/' + `${process.env.CI_JOB_ID || 'N/A'}`;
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
    numPublishers: parseInt(process.env.MQTT_INFLIGHT_NUM_PUBLISHERS) || 1,
    numSubs: parseInt(process.env.MQTT_INFLIGHT_SUBS) || 30,
    maxInflight:
      process.env.MQTT_INFLIGHT_MAX_INFLIGHT === '$MQTT_INFLIGHT_MAX_INFLIGHT'
        ? 2
        : parseInt(process.env.MQTT_INFLIGHT_MAX_INFLIGHT) || 2,
    qos: parseInt(process.env.MQTT_INFLIGHT_QOS) || 2,
    numMessages: parseInt(process.env.MQTT_INFLIGHT_NUM_MESSAGES) || 20,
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
      skip_empty_lines: true,// eslint-disable-line camelcase
      trim: true,
      skip_lines_with_error: true// eslint-disable-line camelcase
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
    records.forEach((record, index) => {
      // Normalize column names to lowercase for case-insensitive matching
      const normalizedRecord = Object.keys(record).reduce((acc, key) => {
        acc[key.toLowerCase()] = record[key];
        return acc;
      }, {});

      // Try multiple subscriber ID column names
      const subscriberId =
        normalizedRecord['subscriberid'] ||
        normalizedRecord['subscriber_id'] ||
        normalizedRecord['subscriberid'] ||
        normalizedRecord['subscriber_id'] ||
        normalizedRecord['id'] ||
        `subscriber-${index + 1}`;

      // Skip invalid subscriber IDs
      if (!subscriberId.match(/^subscriber-\d+$/)) {
        console.log(`Skipping invalid subscriber ID at index ${index}:`, record);
        return;
      }

      // Try multiple message count column names
      const messagesReceived = parseInt(
        normalizedRecord['messagesreceived'] ||
          normalizedRecord['messages_received'] ||
          normalizedRecord['messagecount'] ||
          normalizedRecord['message_count'] ||
          normalizedRecord['receivedmessages'] ||
          normalizedRecord['received_messages'] ||
          normalizedRecord['count'] ||
          0
      );

      if (isNaN(messagesReceived)) {
        parsingErrors.push(`Invalid message count for ${subscriberId} at index ${index}`);
      }

      receivedMap.set(subscriberId, messagesReceived);

      // Check for connection errors
      const error =
        normalizedRecord['error'] ||
        normalizedRecord['errors'] ||
        normalizedRecord['err'] ||
        '';
      if (error && error.toLowerCase().includes('connection closed')) {
        connectionErrors.push(`Subscriber ${subscriberId}: ${error}`);
      }
    });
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

  // Calculate test metrics
  const expectedMessagesPerSubscriber = envVars.numMessages;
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
  console.log('Final Test Outcome:', failedSubscribers > 0 || connectionErrors.length > 0 || subscriberMismatch ? 'Fail' : 'Pass');

  // Prepare Slack report
  const status =
    connectionErrors.length > 0 || failedSubscribers > 0 || subscriberMismatch || parsingErrors.length > 0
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
    (parsingErrors.length > 0 ? `\nParsing Errors:\n${parsingErrors.join('\n')}\n` : '') +
    (connectionErrors.length > 0 ? `\nConnection Errors:\n${connectionErrors.join('\n')}\n` : '') +
    `\nPer-Subscriber Summary:\n` +
    (subscriberDetails.length > 0 ? subscriberDetails.join('\n') : 'No subscriber data available') +
    `\n\nFinal Test Outcome: ${status}`;

  try {
    const data = {
      attachments: [
        {
          fallback: 'MQTT inflight test report',
          pretext: `Litmus UNS MQTT inflight test results ${
            status === 'Pass' ? ':+1:' : ':-1:'
          }`,
          title: 'Gitlab test run | MQTT Inflight',
          text: info,
          fields: [
            {
              title: 'Job:',
              value: jobUrl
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
        "Please provide exactly 1 argument: 'cypress', 'testcontainers', 'testcontainers-static', 'mqtt-stresser', or 'mqtt-inflight'"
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
      throw new Error(
        "Only 'cypress', 'testcontainers', 'testcontainers-static', 'mqtt-stresser', or 'mqtt-inflight' options are allowed."
      );
    }
  } catch (error) {
    console.error('Error:', error.message);
  }
}