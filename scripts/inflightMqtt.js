/* eslint-disable no-console */
import mqtt from 'mqtt';
import readline from 'readline';
import fs from 'fs';
import { Parser } from 'json2csv';

// Create readline interface for user input
const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  // Function to prompt user for input
  function prompt(question) {
    return new Promise((resolve) => {
      rl.question(question, resolve);
    });
  }

  // Custom console.log to also write to a log file
  let logStream = null;
  let logStreamClosed = false;
  const originalConsoleLog = console.log;
  console.log = function (...args) {
    const timestamp = new Date().toISOString();
    const message = `[${timestamp}] ${args.join(' ')}\n`;
    if (logStream && !logStreamClosed) {
      logStream.write(message);
    }
    originalConsoleLog.apply(console, args);
  };

  // Main test function
  async function runTest() {
    // Collect user input for log file and CSV report
    const logFilePath = await prompt('Enter path to save log file (e.g., ./logs/test.log): ') || './logs/test.log';
    const csvReportPath = await prompt('Enter path to save CSV report file (e.g., ./reports/report.csv): ') || './reports/report.csv';

    // Ensure directories exist
    const ensureDir = (filePath) => {
      const dir = filePath.substring(0, filePath.lastIndexOf('/'));
      if (dir && !fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
    };
    ensureDir(logFilePath);
    ensureDir(csvReportPath);

    // Initialize log file
    logStream = fs.createWriteStream(logFilePath, { flags: 'a' });

    // Collect MQTT test inputs
    const brokerUrl = await prompt('Enter MQTT broker URL (default: mqtt://localhost:1883): ') || 'mqtt://localhost:1883';
    const username = await prompt('Enter MQTT username (press Enter for none): ') || undefined;
    const password = await prompt('Enter MQTT password (press Enter for none): ') || undefined;
    const sessionExpiry = parseInt(await prompt('Enter session expiry interval in seconds (default: 300): ') || '300');
    const numPublishers = parseInt(await prompt('Enter number of publishers (default: 1): ') || '1');
    const numSubscribers = parseInt(await prompt('Enter number of subscribers (default: 1): ') || '1');
    const maxInflight = parseInt(await prompt('Enter max inflight window size (default: 2): ') || '2');
    const qos = parseInt(await prompt('Enter QoS level (0, 1, or 2, default: 1): ') || '1');
    const numMessages = parseInt(await prompt('Enter number of messages per publisher (default: 5): ') || '5');
    const storeQoS0 = (await prompt('Store QoS 0 messages when offline? (true/false, default: true): ') || 'true') === 'true';

    // Validate inputs
    if (numPublishers < 1 || numSubscribers < 1) {
      console.error('Number of publishers and subscribers must be at least 1.');
      rl.close();
      return;
    }

    // Estimate publishing duration and warn if session expiry is too short
    const publishDuration = numPublishers * numMessages * 0.5; // 500ms per message
    const totalDuration = publishDuration + 2; // Add 2 seconds for reconnection delay
    if (sessionExpiry < totalDuration) {
      console.warn(`Warning: Session expiry interval (${sessionExpiry}s) is shorter than the estimated test duration (${totalDuration}s). Messages may be lost. Consider increasing the session expiry interval.`);
    }

    console.log(`\nTest Configuration:
    - Broker: ${brokerUrl}
    - Username: ${username || 'none'}
    - Session Expiry Interval: ${sessionExpiry} seconds
    - Number of Publishers: ${numPublishers}
    - Number of Subscribers: ${numSubscribers}
    - Max Inflight: ${maxInflight}
    - QoS: ${qos}
    - Messages per Publisher: ${numMessages}
    - Store QoS 0: ${storeQoS0}
    - Persistent Session: Enabled (clean: false)\n`);

    // MQTT client options
    const topic = 'test/topic';

    // Create arrays for publishers and subscribers
    const publishers = [];
    const subscribers = [];
    const sentMessagesByPublisher = {}; // { publisherId: [messages] }
    const receivedMessagesBySubscriber = {}; // { subscriberId: Set(messages) }
    const subscriberClientIds = []; // Store client IDs for reconnection

    // Function to attach common event listeners to MQTT clients
    function attachEventListeners(client, clientType, clientId) {
      client.on('error', (err) => {
        console.error(`${clientType} ${clientId} error:`, err.message);
      });

      client.on('reconnect', () => {
        console.log(`${clientType} ${clientId} is reconnecting...`);
      });

      client.on('close', () => {
        console.log(`${clientType} ${clientId} connection closed`);
      });

      client.on('packetsend', (packet) => {
        console.log(`${clientType} ${clientId} sent packet: ${packet.cmd}`);
      });

      client.on('packetreceive', (packet) => {
        console.log(`${clientType} ${clientId} received packet: ${packet.cmd}`);
      });
    }

    // Initialize subscribers
    for (let i = 0; i < numSubscribers; i++) {
      const clientIdSub = `subscriber-${i}-${Math.random().toString(16).slice(3)}`;
      const subOptions = {
        clientId: clientIdSub,
        clean: false,
        protocolVersion: 5,
        properties: {
          sessionExpiryInterval: sessionExpiry,
          receiveMaximum: maxInflight
        },
        username,
        password,
        reconnectPeriod: 5000 // Wait 5 seconds before reconnecting
      };
      const subscriber = mqtt.connect(brokerUrl, subOptions);
      subscribers.push(subscriber);
      subscriberClientIds.push(clientIdSub);
      if (!receivedMessagesBySubscriber[clientIdSub]) {
        receivedMessagesBySubscriber[clientIdSub] = new Set();
      }

      subscriber.on('connect', () => {
        console.log(`Subscriber ${clientIdSub} connected`);
        if (!subscriber.disconnecting) {
          subscriber.subscribe(topic, { qos }, (err) => {
            if (err) {console.error(`Subscriber ${clientIdSub} subscription error:`, err.message);}
            else {console.log(`Subscriber ${clientIdSub} subscribed to test/topic with QoS ${qos}`);}
          });
        }
      });

      subscriber.on('message', (topic, message) => {
        const msg = message.toString();
        console.log(`Subscriber ${clientIdSub} received: ${msg}`);
        receivedMessagesBySubscriber[clientIdSub].add(msg); // Use Set to deduplicate
      });

      attachEventListeners(subscriber, 'Subscriber', clientIdSub);
    }

    // Initialize publishers
    for (let i = 0; i < numPublishers; i++) {
      const clientIdPub = `publisher-${i}-${Math.random().toString(16).slice(3)}`;
      const pubOptions = {
        clientId: clientIdPub,
        clean: true,
        username,
        password
      };
      const publisher = mqtt.connect(brokerUrl, pubOptions);
      publishers.push(publisher);
      sentMessagesByPublisher[clientIdPub] = [];

      publisher.on('connect', () => {
        console.log(`Publisher ${clientIdPub} connected`);
      });

      attachEventListeners(publisher, 'Publisher', clientIdPub);
    }

    // Wait for all subscribers to connect and subscribe
    await Promise.all(subscribers.map(sub => new Promise(resolve => {
      sub.on('connect', () => {
        sub.on('packetreceive', (packet) => {
          if (packet.cmd === 'suback') {resolve();}
        });
      });
    })));
    console.log('All subscribers have subscribed');

    // Simulate subscribers going offline
    console.log('Simulating all subscribers offline...');
    await Promise.all(subscribers.map(sub => new Promise(resolve => sub.end(false, {}, resolve))));
    console.log('All subscribers disconnected');

    // Send messages from all publishers
    console.log('Publishers sending messages...');
    for (let i = 0; i < numPublishers; i++) {
      const publisher = publishers[i];
      const clientIdPub = publisher.options.clientId;
      for (let j = 1; j <= numMessages; j++) {
        const message = `Message ${j} from ${clientIdPub}`;
        sentMessagesByPublisher[clientIdPub].push(message);
        publisher.publish(topic, message, { qos, retain: false }, (err) => {
          if (err) {console.error(`Publish error for ${message}:`, err.message);}
          else {console.log(`Sent: ${message}`);}
        });
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }

    // Wait before reconnecting subscribers
    await new Promise(resolve => setTimeout(resolve, 2000));

    // Reconnect subscribers with the same client IDs
    console.log('Reconnecting subscribers...');
    const newSubscribers = [];
    for (let i = 0; i < numSubscribers; i++) {
      const clientIdSub = subscriberClientIds[i];
      const subOptions = {
        clientId: clientIdSub,
        clean: false,
        protocolVersion: 5,
        properties: {
          sessionExpiryInterval: sessionExpiry,
          receiveMaximum: maxInflight
        },
        username,
        password,
        reconnectPeriod: 5000
      };
      const newSubscriber = mqtt.connect(brokerUrl, subOptions);
      newSubscribers.push(newSubscriber);
      if (!receivedMessagesBySubscriber[clientIdSub]) {
        receivedMessagesBySubscriber[clientIdSub] = new Set();
      }

      newSubscriber.on('connect', () => {
        console.log(`Subscriber ${clientIdSub} reconnected`);
        if (!newSubscriber.disconnecting) {
          newSubscriber.subscribe(topic, { qos }, (err) => {
            if (err) {console.error(`Resubscription error for ${clientIdSub}:`, err.message);}
            else {console.log(`Subscriber ${clientIdSub} resubscribed to test/topic`);}
          });
        }
      });

      newSubscriber.on('message', (topic, message) => {
        const msg = message.toString();
        if (!receivedMessagesBySubscriber[clientIdSub].has(msg)) {
          console.log(`Subscriber ${clientIdSub} received after reconnect: ${msg}`);
        }
        receivedMessagesBySubscriber[clientIdSub].add(msg);
      });

      attachEventListeners(newSubscriber, 'Subscriber', clientIdSub);
    }

    // Wait for subscribers to reconnect and resubscribe
    await Promise.all(newSubscribers.map(sub => new Promise(resolve => {
      sub.on('connect', () => {
        sub.on('packetreceive', (packet) => {
          if (packet.cmd === 'suback') {resolve();}
        });
      });
    })));
    console.log('All subscribers have resubscribed');

    // Additional delay to allow message delivery
    await new Promise(resolve => setTimeout(resolve, 5000));

    // Check if all expected messages are received
    const totalMessages = numPublishers * numMessages;
    let intervalId;
    let timeoutTriggered = false;

    intervalId = setInterval(() => {
      const totalReceived = Object.values(receivedMessagesBySubscriber).reduce((sum, messages) => sum + messages.size, 0);
      console.log(`Checking message count: totalReceived=${totalReceived}, expected=${totalMessages * numSubscribers}`);
      if (totalReceived >= totalMessages * numSubscribers) {
        console.log('All messages received, ending test');
        clearInterval(intervalId);
        displayResults(totalMessages, totalReceived);
      } else {
        setTimeout(() => {
          if (!timeoutTriggered) {
            timeoutTriggered = true;
            clearInterval(intervalId);
            console.log(`\nTimeout: Expected ${totalMessages * numSubscribers} total messages across subscribers, but received ${totalReceived} within 90 seconds.`);
            displayResults(totalMessages, totalReceived);
          }
        }, 90000); // Increased timeout to 90 seconds
      }
    }, 1000);

    // Hard timeout to ensure test ends after session expiry
    setTimeout(() => {
      console.log('Hard timeout: Test exceeded session expiry, forcing termination.');
      clearInterval(intervalId);
      const totalReceived = Object.values(receivedMessagesBySubscriber).reduce((sum, messages) => sum + messages.size, 0);
      displayResults(totalMessages, totalReceived);
    }, sessionExpiry * 1000 + 10000); // 10 seconds after session expiry

    // Function to display results table
    async function displayResults(totalMessagesSent, totalMessagesReceived) {
      console.log('\n===== Test Result Summary =====');
      console.log(`Total Messages Sent: ${totalMessagesSent}`);
      console.log(`Total Messages Received: ${totalMessagesReceived}`);
      console.log(`Overall Status: ${totalMessagesReceived >= totalMessagesSent * numSubscribers ? 'Pass' : 'Fail'}`);
      console.log('==============================\n');

      console.log('Detailed Results:');
      const allSentMessages = new Set();
      Object.values(sentMessagesByPublisher).forEach(messages => messages.forEach(msg => allSentMessages.add(msg)));
      const sentMessagesList = Array.from(allSentMessages);

      const results = sentMessagesList.map((sentMsg, index) => {
        const row = { 'Message Number': index + 1, 'Sent Message': sentMsg };
        let allReceived = true;
        Object.keys(receivedMessagesBySubscriber).forEach(subId => {
          if (newSubscribers.some(sub => sub.options.clientId === subId)) {
            const received = receivedMessagesBySubscriber[subId].has(sentMsg);
            row[`Received by ${subId}`] = received ? sentMsg : 'Not Received';
            row[`Status for ${subId}`] = received ? 'Pass' : 'Fail';
            if (!received) {allReceived = false;}
          }
        });
        row['Overall Status'] = allReceived ? 'Pass' : 'Fail';
        return row;
      });

      console.table(results);

      console.log('\nPer-Subscriber Summary:');
      const expectedMessagesPerSubscriber = totalMessagesSent;
      Object.keys(receivedMessagesBySubscriber).forEach(subId => {
        if (newSubscribers.some(sub => sub.options.clientId === subId)) {
          const receivedCount = receivedMessagesBySubscriber[subId].size;
          console.log(`- ${subId}: Received ${receivedCount}/${expectedMessagesPerSubscriber} messages (${receivedCount === expectedMessagesPerSubscriber ? 'Pass' : 'Fail'})`);
        }
      });

      const allMessagesReceivedByAll = Object.values(receivedMessagesBySubscriber).every(messages => messages.size === expectedMessagesPerSubscriber);
      console.log('\nFinal Test Outcome:', allMessagesReceivedByAll ? 'Pass' : 'Fail');

      // Generate CSV report
      const csvFields = ['Message Number', 'Sent Message'];
      Object.keys(receivedMessagesBySubscriber).forEach(subId => {
        if (newSubscribers.some(sub => sub.options.clientId === subId)) {
          csvFields.push(`Received by ${subId}`, `Status for ${subId}`);
        }
      });
      csvFields.push('Overall Status');

      const csvParser = new Parser({ fields: csvFields });
      const csv = csvParser.parse(results);
      fs.writeFileSync(csvReportPath, csv);
      console.log(`CSV report generated at: ${csvReportPath}`);

      await closeConnections();
    }

    async function closeConnections() {
      await Promise.all(newSubscribers.map(sub => new Promise(resolve => {
        sub.end(false, {}, () => {
          console.log(`Subscriber ${sub.options.clientId} connection closed`);
          resolve();
        });
      })));

      await Promise.all(publishers.map(pub => new Promise(resolve => {
        pub.end(false, {}, () => {
          console.log(`Publisher ${pub.options.clientId} connection closed`);
          resolve();
        });
      })));

      logStreamClosed = true;
      logStream.end(() => {
        console.log('Log stream closed');
        rl.close();
      });
    }
  }

  runTest().catch(err => {
    console.error('Test error:', err.message);
    logStreamClosed = true;
    logStream.end();
    rl.close();
  });