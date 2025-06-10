/* eslint-disable no-console */
/* eslint-disable no-inner-declarations */
/* eslint-disable-next-line camelcase */
import fs from 'fs/promises';
import axios from 'axios';
import _ from 'lodash';
import * as dotenv from 'dotenv';
import { parse } from 'csv-parse/sync';

dotenv.config();

const mochaReportPath = './reports/results.json';
const cypressReportPath = './reports/cy.custom.json';
const mqttInflightReportPath = './reports/inflight-report.csv';

const getMessageFields = () => {
  const commit = process.env.UPSTREAM_COMMIT || '';
  const commitShort = commit ? commit.slice(0, 8) : 'N/A';
  const commitsUrl = 'https://github.com/tahoe/tahoe-mqtt/-/commit/';
  const commitUrl = commit ? commitsUrl + commit : 'N/A';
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
      title: 'Reference',
      value: commitUrl
    },
    {
      title: 'Pipeline Test Report',
      value: `${pipelineUrl}/test_report`
    },
    {
      title: 'Job',
      value: jobUrl
    }
  ];
};

const getMessageContent = (total, passes, failures, pending, fields, failedTests) => {
  const title = process.env.CYPRESS === 'yes' ? 'GitLab Test Run | Cypress' : 'GitLab Test Run | Testcontainers';
  const executionMark = failures === 0 ? ':+1:' : ':-1:';
  const mainPart =
    `Test Summary:${'\xa0'.repeat(10)}` +
    `Total: ${total}${'\xa0'.repeat(4)}` +
    `Passed: ${passes}${'\xa0'.repeat(4)}` +
    `Failed: ${failures}${'\xa0'.repeat(4)}` +
    `Skipped: ${pending}${'\xa0'.repeat(4)}\n`;

  const formattedFailedTests = failedTests.length > 0 ? _.map(failedTests, (f) => f.title) : [];
  const text =
    formattedFailedTests.length === 0
      ? mainPart
      : mainPart + `Failures:\n\`\`\`${formattedFailedTests.join('\n')}\`\`\``;

  return {
    attachments: [
      {
        fallback: 'Litmus UNS Integration/Cypress UI Tests Slack Report',
        pretext: `Litmus UNS Test Results ${executionMark}`,
        title,
        text,
        fields,
        color: failures === 0 ? 'good' : 'danger'
      }
    ]
  };
};

const getResults = async (path) => {
  try {
    const data = await fs.readFile(path, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.error(`Error reading results file ${path}: ${error.message}`);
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
        title: 'Environment URL',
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
      throw new Error('Missing SLACK_WEBHOOK environment variable');
    }

    await axios.post(url, data);
    console.log(`Slack report sent successfully for ${reportPath}`);
  } catch (error) {
    console.error(`Error sending test results for ${reportPath}: ${error.message}`);
    throw error;
  }
};

const readLogFile = async () => {
  const logPath = './reports/stress.log';
  try {
    return await fs.readFile(logPath, 'utf8');
  } catch (error) {
    console.error(`Error reading log file ${logPath}: ${error.message}`);
    return 'Unable to read stress.log';
  }
};

const stresserSend = async () => {
  const gitlabUrl = 'https://github.com/tahoe/tahoe-tests/-/';
  const jobUrl = process.env.CI_JOB_ID ? `${gitlabUrl}jobs/${process.env.CI_JOB_ID}` : 'N/A';

  const info =
    `Host:${'\xa0'.repeat(13)}\`${process.env.HOST || 'N/A'}\`\n` +
    `Test User:${'\xa0'.repeat(6)}\`${process.env.USERNAME || 'N/A'}\`\n` +
    `# of Msgs:${'\xa0'.repeat(5)}\`${process.env.MSGS || 'N/A'}\`\n` +
    `# of Clients:${'\xa0'.repeat(3)}\`${process.env.CLIENTS || 'N/A'}\`\n` +
    `QoS:${'\xa0'.repeat(14)}\`${process.env.QOS || 'N/A'}\`\n`;

  const logContent = await readLogFile();

  try {
    const data = {
      attachments: [
        {
          fallback: 'MQTT Stress Test with mqtt-stresser',
          pretext: 'Litmus UNS Performance Test Results',
          title: 'GitLab Test Run with mqtt-stresser',
          text: `${info}\`\`\`${logContent}\`\`\``,
          fields: [
            {
              title: 'Job',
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
      throw new Error('Missing SLACK_WEBHOOK environment variable');
    }

    await axios.post(url, data);
    console.log('Slack report sent successfully for mqtt-stresser');
  } catch (error) {
    console.error(`Error sending stress test results: ${error.message}`);
    throw error;
  }
};

const mqttInflightSend = async () => {
  const gitlabUrl = 'https://github.com/tahoe/tahoe-tests/-/';
  const jobUrl = process.env.CI_JOB_ID ? `${gitlabUrl}jobs/${process.env.CI_JOB_ID}` : 'N/A';
  const reportPath = mqttInflightReportPath;

  let summary = '===== MQTT INFLIGHT TEST SUMMARY =====\n';
  let hasFailures = false;
  let passedSubs = 0;
  let failedSubs = 0;
  let totalSent = 0;
  let totalReceived = 0;
  let numSubs = 0;
  let testConfig = '';

  try {
    // Read and parse CSV report
    const csvContent = await fs.readFile(reportPath, 'utf8');
    const records = parse(csvContent, {
      columns: true,
      // eslint-disable-next-line camelcase
      skip_empty_lines: true,
      trim: true
    });

    if (!records || records.length === 0) {
      throw new Error('No data found in CSV report');
    }

    // Extract configuration from environment variables
    testConfig =
      `Broker: ${process.env.MQTT_INFLIGHT_BROKER || 'N/A'}\n` +
      `Topic: ${process.env.MQTT_INFLIGHT_TOPIC || 'N/A'}\n` +
      `QoS: ${process.env.MQTT_INFLIGHT_QOS || 'N/A'}\n` +
      `Publishers: ${process.env.MQTT_INFLIGHT_PUBLISHERS || 'N/A'}\n` +
      `Subscribers: ${process.env.MQTT_INFLIGHT_SUBS || 'N/A'}\n` +
      `Messages per Publisher: ${process.env.MQTT_INFLIGHT_MESSAGES_PER_PUB || 'N/A'}\n` +
      `Max Inflight: ${process.env.MQTT_INFLIGHT_MAX_INFLIGHT || 'N/A'}\n` +
      `Session Expiry: ${process.env.MQTT_INFLIGHT_SESSION_EXPIRY || 'N/A'}s\n` +
      `Store QoS 0: ${process.env.MQTT_INFLIGHT_STORE_QOS0 || 'N/A'}\n`;

    // Calculate metrics
    numSubs = parseInt(process.env.MQTT_INFLIGHT_SUBS, 10) || 0;
    const numPubs = parseInt(process.env.MQTT_INFLIGHT_PUBLISHERS, 10) || 0;
    const messagesPerPub = parseInt(process.env.MQTT_INFLIGHT_MESSAGES_PER_PUB, 10) || 0;
    totalSent = numPubs * messagesPerPub;

    if (totalSent === 0 || numSubs === 0) {
      throw new Error('Invalid test configuration: zero messages or subscribers');
    }

    const subscriberReceived = {};

    // Process each record to count received messages per subscriber
    records.forEach((record) => {
      Object.keys(record).forEach((key) => {
        if (key.startsWith('Received by subscriber-')) {
          const subId = key.replace('Received by ', '');
          subscriberReceived[subId] = subscriberReceived[subId] || 0;
          if (record[key] !== 'Not Received') {
            subscriberReceived[subId]++;
          }
        }
      });
    });

    // Generate per-subscriber summary
    for (let i = 1; i <= numSubs; i++) {
      const subId = `subscriber-${i}`;
      const receivedCount = subscriberReceived[subId] || 0;
      totalReceived += receivedCount;
      const status = receivedCount >= totalSent ? 'PASS' : 'FAIL';

      if (status === 'FAIL') {
        hasFailures = true;
        failedSubs++;
      } else {
        passedSubs++;
      }

      summary += `Subscriber ${subId}\n` + `  • Received: ${receivedCount}/${totalSent}\n` + `  • Status: ${status}\n\n`;
    }

    // Finalize summary
    summary += `Total Messages Sent: ${totalSent}\n` + `Total Messages Received: ${totalReceived}\n` + `Passed Subscribers: ${passedSubs}\n` + `Failed Subscribers: ${failedSubs}\n`;
    const overallStatus = hasFailures
      ? '===== FINAL OUTCOME: ONE OR MORE SUBSCRIBERS FAILED ====='
      : '===== FINAL OUTCOME: ALL SUBSCRIBERS PASSED =====';
    summary = `${overallStatus}\n\nTest Configuration:\n${testConfig}\n${summary}\n====================================\n`;
  } catch (error) {
    console.error(`Error processing MQTT inflight report: ${error.message}`);
    summary += `Error: Unable to process report (${error.message})\n====================================\n`;
    hasFailures = true;

    // Construct Slack message for error case
    const slackMessage = {
      attachments: [
        {
          fallback: 'MQTT Inflight Test Summary Report',
          pretext: `*Litmus UNS MQTT Inflight Test Results* :-1:`,
          title: 'GitLab Test Run | MQTT Inflight',
          text: `\`\`\`${summary}\`\`\``,
          fields: [
            {
              title: 'Job URL',
              value: jobUrl,
              short: false
            }
          ],
          color: 'danger'
        }
      ]
    };

    const slackWebhook = process.env.SLACK_WEBHOOK || 'N/A';
    if (slackWebhook === 'N/A') {
      console.error('SLACK_WEBHOOK environment variable not set');
      process.exit(1);
    }

    try {
      await axios.post(slackWebhook, slackMessage);
      console.log('Slack error notification sent successfully for mqtt-inflight');
    } catch (slackError) {
      console.error(`Failed to send Slack error notification: ${slackError.message}`, slackError.response?.data || '');
    }
    process.exit(1); // Exit with failure code
  }

  const executionMark = hasFailures ? ':-1:' : ':+1:';

  // Construct Slack message for successful case
  const slackMessage = {
    attachments: [
      {
        fallback: 'MQTT Inflight Test Summary Report',
        pretext: `*Litmus UNS MQTT Inflight Test Results* ${executionMark}`,
        title: 'GitLab Test Run | MQTT Inflight',
        text: `\`\`\`${summary}\`\`\``,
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

  // Send Slack notification
  const slackWebhook = process.env.SLACK_WEBHOOK || 'N/A';
  if (slackWebhook === 'N/A') {
    console.error('SLACK_WEBHOOK environment variable not set');
    process.exit(1);
  }

  try {
    await axios.post(slackWebhook, slackMessage);
    console.log('Slack report sent successfully for mqtt-inflight');
  } catch (error) {
    console.error(`Failed to send Slack message: ${error.message}`, error.response?.data || '');
    process.exit(1);
  }
};

const args = process.argv.slice(2);

if (args[0] === '--projectRoot') {
  // Do nothing
} else {
  try {
    if (args.length !== 1) {
      throw new Error("Please provide exactly one argument: 'cypress', 'testcontainers', 'testcontainers-static', 'mqtt-stresser', or 'mqtt-inflight'");
    }

    const action = args[0].toLowerCase();
    switch (action) {
      case 'cypress':
        reportSend(cypressReportPath, true);
        break;
      case 'testcontainers':
        reportSend(mochaReportPath);
        break;
      case 'testcontainers-static':
        reportSend(mochaReportPath, true);
        break;
      case 'mqtt-stresser':
        stresserSend();
        break;
      case 'mqtt-inflight':
        mqttInflightSend();
        break;
      default:
        throw new Error("Only 'cypress', 'testcontainers', 'testcontainers-static', 'mqtt-stresser', or 'mqtt-inflight' options are allowed.");
    }
  } catch (error) {
    console.error(`Error: ${error.message}`);
    process.exit(1);
  }
}