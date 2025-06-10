/* eslint-disable no-console */
/* eslint-disable no-inner-declarations */
/* eslint-disable-next-line camelcase */
import fs from 'fs';
import axios from 'axios';
import _ from 'underscore';
import * as dotenv from 'dotenv';

dotenv.config();

const mochaReportPath = './reports/results.json';
const cypressReportPath = './reports/cy.custom.json';

const getMessageFields = () => {
  const commit = process.env.UPSTREAM_COMMIT || 'N/A';
  const commitShort = commit !== 'N/A' ? commit.slice(0, 8) : 'N/A';
  const commitsUrl = 'https://github.com/tahoe/tahoe-mqtt/-/commit/';
  const commitUrl = commit !== 'N/A' ? commitsUrl + commit : 'N/A';
  const gitlabUrl = 'https://github.com/tahoe/tahoe-tests/-/';
  const jobUrl = process.env.CI_JOB_ID ? `${gitlabUrl}jobs/${process.env.CI_JOB_ID}` : 'N/A';
  const pipelineUrl = process.env.CI_PIPELINE_ID ? `${gitlabUrl}pipelines/${process.env.CI_PIPELINE_ID}` : 'N/A';
  const refB = process.env.TYPE === 'tag' ? 'Tag:' : 'Branch:';
  return [
    {
      title: 'Environment',
      value:
        `${refB} \`${process.env.UPSTREAM_REF || 'N/A'}\` | Commit: \`${commitShort}\`\n` +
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

const getMessageContent = (total, passes, failures, pending, fields, failedTests) => {
  const title = process.env.CYPRESS === 'yes' ? 'Gitlab test run | Cypress' : 'Gitlab test run | Testcontainers';
  const executionMark = failures === 0 ? ':+1:' : ':-1:';
  const mainPart =
    `Test summary:${'\xa0'.repeat(10)}` +
    `Total: ${total}${' '.repeat(4)}` +
    `Passed: ${passes}${' '.repeat(4)}` +
    `Failed: ${failures}${' '.repeat(4)}` +
    `Skipped: ${pending}${' '.repeat(4)}\n`;

  const formattedFailedTests = failedTests.length > 0 ? _.map(failedTests, (f) => f.title) : [];
  const text =
    formattedFailedTests.length === 0
      ? mainPart
      : mainPart + `Failures:\n\`\`\`\n${formattedFailedTests.join('\n')}\n\`\`\``;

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
    console.error('Error reading results file:', error.message);
    throw error;
  }
};

const reportSend = async (reportPath = undefined, staticEnv = false) => {
  try {
    if (!reportPath) {
      throw new Error('Report path is undefined');
    }
    const results = await getResults(reportPath);
    const { tests: total, passes, failures, pending } = results.stats || {};
    const failedTests = results.failures || [];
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
    const data = getMessageContent(total, passes, failures, pending, fields, failedTests);
    const url = process.env.SLACK_WEBHOOK || 'N/A';

    if (url === 'N/A') {
      console.error('SLACK_WEBHOOK environment variable not set');
      throw new Error('Missing SLACK_WEBHOOK');
    }

    return axios.post(url, data);
  } catch (error) {
    console.error('Error sending test results:', error.message);
    throw error;
  }
};

const readLogFile = async () => {
  const logPath = './reports/stress.log';
  try {
    return await fs.promises.readFile(logPath, 'utf8');
  } catch (error) {
    console.error('Error reading log file:', error.message);
    throw error;
  }
};

const stresserSend = async () => {
  const gitlabUrl = 'https://github.com/tahoe/tahoe-tests/-/';
  const jobUrl = process.env.CI_JOB_ID ? `${gitlabUrl}jobs/${process.env.CI_JOB_ID}` : 'N/A';

  const info =
    `Host:${'\xa0'.repeat(13)}\`${process.env.HOST || 'N/A'}\`\n` +
    `Test user:${'\xa0'.repeat(6)}\`${process.env.USERNAME || 'N/A'}\`\n` +
    `# of msgs:${'\xa0'.repeat(5)}\`${process.env.MSGS || 'N/A'}\`\n` +
    `# of clients:${'\xa0'.repeat(3)}\`${process.env.CLIENTS || 'N/A'}\`\n` +
    `QoS:${'\xa0'.repeat(14)}\`${process.env.QOS || 'N/A'}\`\n`;

  const logContent = await readLogFile();

  try {
    const data = {
      attachments: [
        {
          fallback: 'MQTT stress test with mqtt-stresser',
          pretext: 'Litmus UNS performance test results',
          title: 'Gitlab test run with mqtt-stresser',
          text: `${info}\`\`\`\n${logContent}\n\`\`\``,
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

    if (url === 'N/A') {
      console.error('SLACK_WEBHOOK environment variable not set');
      throw new Error('Missing SLACK_WEBHOOK');
    }

    return axios.post(url, data);
  } catch (error) {
    console.error('Error sending stress test results:', error.message);
    throw error;
  }
};

const mqttInflightSend = async (receivedMap = new Map(), totalMessages = 0, numSubs = 0) => {
  const gitlabUrl = 'https://github.com/tahoe/tahoe-tests/-/';
  const jobUrl = process.env.CI_JOB_ID ? `${gitlabUrl}jobs/${process.env.CI_JOB_ID}` : 'N/A';

  // Validate and sanitize inputs
  totalMessages = parseInt(process.env.MQTT_INFLIGHT_PUBLISHERS, 10) * parseInt(process.env.MQTT_INFLIGHT_MESSAGES_PER_PUB, 10) || 0;
  numSubs = parseInt(process.env.MQTT_INFLIGHT_SUBS, 10) || 0;

  // Simulate receivedMap if empty
  if (!receivedMap.size) {
    console.warn('⚠️ Empty receivedMap: Simulating placeholder data');
    for (let i = 0; i < numSubs; i++) {
      receivedMap.set(`sub-${i}`, new Set()); // No messages received
    }
  }

  // Debug log inputs
  console.log('🔍 mqttInflightSend Inputs:', {
    totalMessages,
    numSubs,
    receivedMapKeys: Array.from(receivedMap.keys()),
    receivedMapSize: receivedMap.size
  });

  // Test configuration
  const testConfig =
    `Broker: ${process.env.MQTT_INFLIGHT_BROKER || 'N/A'}\n` +
    `Topic: ${process.env.MQTT_INFLIGHT_TOPIC || 'N/A'}\n` +
    `QoS: ${process.env.MQTT_INFLIGHT_QOS || 'N/A'}\n` +
    `Publishers: ${process.env.MQTT_INFLIGHT_PUBLISHERS || 'N/A'}\n` +
    `Subscribers: ${process.env.MQTT_INFLIGHT_SUBS || 'N/A'}\n` +
    `Messages per Publisher: ${process.env.MQTT_INFLIGHT_MESSAGES_PER_PUB || 'N/A'}\n` +
    `Max Inflight: ${process.env.MQTT_INFLIGHT_MAX_INFLIGHT || 'N/A'}\n` +
    `Session Expiry: ${process.env.MQTT_INFLIGHT_SESSION_EXPIRY || 'N/A'}s\n` +
    `Store QoS 0: ${process.env.MQTT_INFLIGHT_STORE_QOS0 || 'N/A'}\n`;

  // Generate summary
  let summary = '===== MQTT INFLIGHT TEST SUMMARY =====\n';
  summary += `Test Configuration:\n${testConfig}\n`;
  summary += `Total Messages Sent: ${totalMessages}\n`;
  summary += `Number of Subscribers: ${numSubs}\n\n`;

  let hasFailures = false;
  let passed = 0;
  let failed = 0;
  let totalReceived = 0;

  for (let i = 0; i < numSubs; i++) {
    const clientId = `sub-${i}`;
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
  const note = 'Note: Results are placeholders due to MQTT test failure. Check job logs for details.';
  summary += `${note}\n`;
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
        pretext: `*Litmus UNS MQTT Inflight Summary* ${executionMark}`,
        title: 'GitLab Test Run | MQTT Inflight',
        text: `\`\`\`\n${summary}\n\`\`\``,
        fields: [
          {
            title: 'Job URL',
            value: jobUrl,
            short: false
          }
        ],
        color: hasFailures ? 'danger' : 'good'
      }
    ]
  };

  // Check Slack webhook
  const slackWebhook = process.env.SLACK_WEBHOOK || 'N/A';
  if (slackWebhook === 'N/A') {
    console.error('❌ SLACK_WEBHOOK environment variable not set');
    throw new Error('Missing SLACK_WEBHOOK');
  }

  // Send Slack notification
  try {
    await axios.post(slackWebhook, slackMessage);
    console.log('✅ Slack report sent successfully');
  } catch (err) {
    console.error('❌ Failed to send Slack message:', err.message, err.response?.data || '');
    throw err;
  }
};

module.exports = mqttInflightSend;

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
      const totalMessages = parseInt(process.env.MQTT_INFLIGHT_PUBLISHERS, 10) * parseInt(process.env.MQTT_INFLIGHT_MESSAGES_PER_PUB, 10) || 0;
      const numSubs = parseInt(process.env.MQTT_INFLIGHT_SUBS, 10) || 0;
      const receivedMap = new Map();
      mqttInflightSend(receivedMap, totalMessages, numSubs);
    } else {
      throw new Error(
        "Only 'cypress', 'testcontainers', 'testcontainers-static', 'mqtt-stresser', or 'mqtt-inflight' options are allowed."
      );
    }
  } catch (error) {
    console.error('Error:', error.message);
    process.exit(1);
  }
}