import mqtt from "mqtt";

const brokerUrl = "mqtts://ub7f0376.ala.us-east-1.emqxsl.com:8883";
const topic = "uns/test/session";
const clientId = "uns-subscriber-test";
const username = /*"inftest"*/ "admin";
const password = /*"9@6PE42Y_YXyQrKhB"*/"password";

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

async function runTest() {
  console.log("== Inflight msg delivery Test ==");

  const publishedMessages = [];
  const receivedMessages = [];

  const offlineDurations = [50000, 55000, 60000]; // offline cycles
  const batchSize = 10; // messages per batch per cycle

  const createSubscriber = () =>
    mqtt.connect(brokerUrl, {
      clientId,
      clean: false,
      username,
      password,
      reconnectPeriod: 0,
      properties: { sessionExpiryInterval: 75 },
    });

  // Initial subscriber
  let subscriber = createSubscriber();
  subscriber.on("connect", () => {
    console.log("[Subscriber] Connected");
    subscriber.subscribe(topic, { qos: 2 }, (err) => {
      if (err) console.error("[Subscriber] Subscription error:", err);
      else console.log("[Subscriber] Subscribed to topic");
    });
  });

  subscriber.on("message", (_, msg) => {
    const m = msg.toString();
    if (!receivedMessages.includes(m)) receivedMessages.push(m);
    console.log(`[Subscriber] ${m}`);
  });

  // Publisher
  const publisher = mqtt.connect(brokerUrl, { clientId: "uns-publisher", username, password });
  publisher.on("connect", () => console.log("[Publisher] Connected"));
  publisher.on("error", (err) => console.error("[Publisher] Error:", err));

  // Publish initial batch
  for (let i = 1; i <= batchSize; i++) {
    const msg = `test message${i}`;
    publishedMessages.push(msg);
    publisher.publish(topic, msg, { qos: 2 }, (err) => {
      if (err) console.error(`[Publisher] Failed to publish ${msg}:`, err);
      else console.log(`[Publisher] Published: ${msg}`);
    });
  }

  await delay(3000);

  let lastMessageIndex = batchSize;

  // Offline/online cycles
  for (let cycle = 0; cycle < offlineDurations.length; cycle++) {
    console.log(`[Test] Cycle ${cycle + 1} - Disconnect subscriber abruptly`);
    //subscriber.stream.destroy();
    subscriber.end(false)
    await delay(offlineDurations[cycle]);

    // Publish next batch
    for (let i = 1; i <= batchSize; i++) {
      lastMessageIndex++;
      const msg = `test message${lastMessageIndex}`;
      publishedMessages.push(msg);
      publisher.publish(topic, msg, { qos: 2 }, (err) => {
        if (err) console.error(`[Publisher] Failed to publish ${msg}:`, err);
        else console.log(`[Publisher] Published: ${msg}`);
      });
    }

    await delay(3000);

    console.log(`[Test] Cycle ${cycle + 1} - Reconnect subscriber`);
    subscriber = createSubscriber();
    subscriber.on("connect", () => {
      console.log("[Subscriber] Reconnected");
      subscriber.subscribe(topic, { qos: 2 }, (err) => {
        if (err) console.error("[Subscriber] Subscription error:", err);
        else console.log("[Subscriber] Subscribed to topic");
      });
    });

    subscriber.on("message", (_, msg) => {
      const m = msg.toString();
      if (!receivedMessages.includes(m)) receivedMessages.push(m);
      console.log(`[Subscriber] After reconnect: ${m}`);
    });

    subscriber.on("error", (err) => console.error("[Subscriber] Error:", err));

    await delay(10000); // Increased to 30s to allow message delivery
  }

  // Results
  const dropped = publishedMessages.filter((m) => !receivedMessages.includes(m));
  const successRate = ((publishedMessages.length - dropped.length) / publishedMessages.length * 100).toFixed(2);

  console.log("\n=== Test Summary ===");
  console.log(`Total Published: ${publishedMessages.length}`);
  console.log(`Total Received: ${receivedMessages.length}`);
  console.log(`Dropped Count: ${dropped.length}`);
  console.log(`Dropped Messages: ${dropped.join(", ") || "None"}`);
  console.log(`Success Rate: ${successRate}%`);
  console.log("====================\n");

  publisher.end();
  subscriber.end();
}

runTest();
