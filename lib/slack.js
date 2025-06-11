/* eslint-disable no-console */

import fs from 'fs';
import axios from 'axios';
import _ from 'underscore';
import * as dotenv from 'dotenv';

dotenv.config();

const mochaReportPath = './reports/results.json';
const cypressReportPath = './reports/cy.custom.json';
// eslint-disable-next-line no-unused-vars
const mqttInflightReportPath = './reports/custom_report.csv';

const getMessageFields = () => {
  const commit = process.env.UPSTREAM_COMMIT || '';
  const commitShort = commit.slice(0, 8);
  const commitsUrl =
    'https://gitlabinternal.litmusloop.com/tahoe/tahoe-mqtt/-/commit/';
  const commitUrl = commitsUrl + commit;
  const gitlabUrl =
    'https://gitlabinternal.litmusloop.com/tahoe/tahoe-tests/-/';
  const jobUrl =
    gitlabUrl +
    'jobs/' +
    `${process.env.CI_JOB_ID || 'N/A'}` +
    `${process.envVars.job_url || 'N/A'}`;
  const pipelineUrl =
    gitlabUrl + 'pipelines/' + `${process.env.CI_PIPELINE_ID || 'N/A'}`;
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
        value: process.env.TEST_URL || 'N/A'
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
  const jobUrl = gitlabUrl + 'jobs/' + `${process.env.CI_JOB_ID || 'N/A'}`;

  const info =
    `Host:${'\xa0'.repeat(13)} \`${process.env.HOST || 'N/A'}\`` +
    '\n' +
    `Test user:${'\xa0'.repeat(6)} \`${process.env.USERNAME || 'N/A'}\`` +
    '\n' +
    `# of msgs:${'\xa0'.repeat(5)} \`${process.env.MSGS || 'N/A'}\`` +
    '\n' +
    `# of clients:${'\xa0'.repeat(3)} \`${process.env.CLIENTS || 'N/A'}\`` +
    '\n' +
    `QoS:${'\xa0'.repeat(14)} \`${process.env.QOS || 'N/A'}\`` +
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

// Updated function for MQTT inflight test reporting
const mqttInflightSend = async () => {
  const gitlabUrl = 'https://gitlabinternal.litmusloop.com/tahoe/tahoe-tests/-/';
  const jobUrl = gitlabUrl + 'jobs/' + `${process.env.CI_JOB_ID || 'N/A'}`;
  const reportPath = './reports/custom_report.csv';

  // Load csv-parse dynamically
  let parse;
  try {
    const csvParse = await import('csv-parse/sync');
    parse = csvParse.parse;
  } catch (error) {
    console.error('Failed to load csv-parse:', error.message);
    process.exit(1);
  }

  // Validate environment variables
  const envVars = {
    broker: process.env.MQTT_INFLIGHT_BROKER || 'mqtt://10.17.2.119:1883',
    topic: process.env.MQTT_INFLIGHT_TOPIC || 't/2',
    username: process.env.MQTT_INFLIGHT_USERNAME || 'testinf',
    sessionExpiry: parseInt(process.env.MQTT_INFLIGHT_SESSION_EXPIRY) || 30,
    numPublishers: parseInt(process.env.MQTT_INFLIGHT_NUM_PUBLISHERS) || 1,
    numSubs: parseInt(process.env.MQTT_INFLIGHT_SUBS) || 30,
    maxInflight: process.env.MQTT_INFLIGHT_MAX_INFLIGHT === '$MQTT_INFLIGHT_MAX_INFLIGHT' ? 2 : parseInt(process.env.MQTT_INFLIGHT_MAX_INFLIGHT) || 2,
    qos: parseInt(process.env.MQTT_INFLIGHT_QOS) || 1,
    numMessages: parseInt(process.env.MQTT_INFLIGHT_NUM_MESSAGES) || 20,
    storeQos0: process.env.MQTT_INFLIGHT_STORE_QOS0 === 'true'
  };

  if (!envVars.broker || !envVars.topic || isNaN(envVars.numSubs) || isNaN(envVars.numMessages)) {
    console.error('Invalid environment variables:', envVars);
    process.exit(1);
  }

  // Read and parse CSV report
  let records;
  try {
    if (!fs.existsSync(reportPath)) {
      console.error(`Report file not found: ${reportPath}`);
      process.exit(1);
    }
    const fileContent = await fs.promises.readFile(reportPath, 'utf8');
    records = parse(fileContent, { columns: true, skip_empty_lines: true, trim: true });// eslint-disable-line camelcase
    console.log('Parsed CSV Records:', records); // Debug log
  } catch (error) {
    console.error('Failed to parse CSV:', error.message);
    process.exit(1);
  }

  // Build receivedMap and track errors
  const receivedMap = new Map();
  let connectionErrors = [];
  let failedSubscribers = 0;
  records.forEach((record, index) => {
    // Skip header-like rows
    if (record.subscriberId && (record.subscriberId.includes('Message Number') || !record.subscriberId.startsWith('subscriber-'))) {
      console.log(`Skipping header-like row at index ${index}:`, record);
      return;
    }
    const subscriberId = record.subscriberId || `subscriber-${record.id || index + 1}`;
    const messagesReceived = parseInt(record.messagesReceived) || 0;
    receivedMap.set(subscriberId, messagesReceived);
    if (record.error && record.error.includes('connection closed')) {
      connectionErrors.push(`Subscriber ${subscriberId}: ${record.error}`);
    }
  });

  if (receivedMap.size === 0) {
    console.error('Empty receivedMap after parsing CSV');
    process.exit(1);
  }

  console.log('Received Map:', Array.from(receivedMap.entries())); // Debug log

  // Calculate test metrics
  const totalMessagesSent = envVars.numMessages * envVars.numPublishers;
  const expectedMessagesPerSubscriber = envVars.numMessages;
  const totalExpectedReceived = expectedMessagesPerSubscriber * envVars.numSubs;
  let totalMessagesReceived = 0;
  const subscriberDetails = Array.from(receivedMap.entries()).map(([id, received]) => {
    const missing = expectedMessagesPerSubscriber - received;
    const status = received >= expectedMessagesPerSubscriber && !connectionErrors.some(err => err.includes(id)) ? 'PASS' : 'FAIL';
    if (status === 'FAIL') {failedSubscribers++;}
    totalMessagesReceived += received;
    return `Subscriber ${id}\n  • Received: ${received}/${expectedMessagesPerSubscriber}\n  • Missing: ${missing}\n  • Status: ${status}`;
  });

  // Prepare Slack report
  const status = connectionErrors.length > 0 || failedSubscribers > 0 ? 'SOME SUBSCRIBERS FAILED' : 'ALL SUBSCRIBERS PASSED';
  const info =
    `===== FINAL OUTCOME: ${status} =====\n` +
    `===== MQTT INFLIGHT TEST SUMMARY =====\n` +
    `Test Configuration:\n` +
    `Broker: ${envVars.broker}\n` +
    `Topic: ${envVars.topic}\n` +
    `Username: ${envVars.username}\n` +
    `Session Expiry Interval: ${envVars.sessionExpiry} seconds\n` +
    `Number of Publishers: ${envVars.numPublishers}\n` +
    `Number of Subscribers: ${envVars.numSubs}\n` +
    `Max Inflight: ${envVars.maxInflight}\n` +
    `QoS: ${envVars.qos}\n` +
    `Messages per Publisher: ${envVars.numMessages}\n` +
    `Store QoS 0: ${envVars.storeQos0}\n` +
    `Persistent Session: Enabled (clean: false)\n\n` +
    `Total Messages Sent: ${totalMessagesSent}\n` +
    `Number of Subscribers: ${envVars.numSubs}\n` +
    `Expected Messages per Subscriber: ${expectedMessagesPerSubscriber}\n` +
    `Total Expected Received Messages: ${totalExpectedReceived}\n\n` +
    `${subscriberDetails.join('\n\n')}\n\n` +
    `Total Messages Received: ${totalMessagesReceived}\n` +
    `Passed Subscribers: ${envVars.numSubs - failedSubscribers}\n` +
    `Failed Subscribers: ${failedSubscribers}\n` +
    (connectionErrors.length > 0 ? `Connection Errors:\n\`\`\`${connectionErrors.join('\n')}\`\`\`\n` : '') +
    `====================================`;

  try {
    const data = {
      attachments: [
        {
          fallback: 'MQTT inflight test report',
          pretext: `Litmus UNS MQTT inflight test results ${status === 'ALL SUBSCRIBERS PASSED' ? ':+1:' : ':-1:'}`,
          title: 'Gitlab test run | MQTT Inflight',
          text: info,
          fields: [
            {
              title: 'Job:',
              value: jobUrl
            }
          ],
          color: status === 'ALL SUBSCRIBERS PASSED' ? 'good' : 'danger'
        }
      ]
    };
    const url = process.env.SLACK_WEBHOOK || 'N/A';

    const response = await axios.post(url, data);
    if (response.status !== 200) {
      console.error('Slack report failed:', response.status, response.data);
      process.exit(1);
    }
    console.log('Slack report sent successfully');

    // Fail if there were connection errors or failed subscribers
    if (connectionErrors.length > 0 || failedSubscribers > 0) {
      process.exit(1);
    }
  } catch (error) {
    console.error('Failed to send Slack report:', error.message);
    process.exit(1);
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
      await reportSend(cypressReportPath, true);
    } else if (action === 'testcontainers') {
      await reportSend(mochaReportPath);
    } else if (action === 'testcontainers-static') {
      await reportSend(mochaReportPath, true);
    } else if (action === 'mqtt-stresser') {
      await stresserSend();
    } else if (action === 'mqtt-inflight') {
      await mqttInflightSend();
    } else {
      throw new Error(
        "Only 'cypress', 'testcontainers', 'mqtt-stresser', or 'mqtt-inflight' options are allowed."
      );
    }
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1); // Ensure script fails on error
  }
}
