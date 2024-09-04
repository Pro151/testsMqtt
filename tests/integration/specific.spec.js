import * as chai from 'chai';
const expect = chai.expect;

import log from '../../lib/log.js';
import { unwrap } from '../../common/helper.js';

import { authenticate } from '../../src/integration/handlers/keycloak.js';
import { UNS } from '../../src/integration/handlers/UNS.js';

export default function () {
  it('Should check if multiple subscribers are receiving messages - IDE-166 #C3895445', async function () {
    const msgs1 = [];
    const msgs2 = [];
    const msgs3 = [];
    const msgs4 = [];

    const topicSegment = unwrap('unit{segment_randint}');

    await this.client1.subscribe(`specific/subscribers/topic/${topicSegment}`);
    await this.client2.subscribe(`specific/subscribers/topic/${topicSegment}`);
    await this.client3.subscribe(`specific/subscribers/topic/${topicSegment}`);
    await this.client4.subscribe(`specific/subscribers/topic/${topicSegment}`);

    this.client1.on('message', (t, payload) => {
      msgs1.push(payload.toString());
      // log.debug(`Client 1 received a message on ${t}: ${payload.toString()}`);
    });
    this.client2.on('message', (t, payload) => {
      msgs2.push(payload.toString());
      // log.debug(`Client 2 received a message on ${t}: ${payload.toString()}`);
    });
    this.client3.on('message', (t, payload) => {
      msgs3.push(payload.toString());
      // log.debug(`Client 3 received a message on ${t}: ${payload.toString()}`);
    });
    this.client4.on('message', (t, payload) => {
      msgs4.push(payload.toString());
      // log.debug(`Client 4 received a message on ${t}: ${payload.toString()}`);
    });

    const times = Array.from({ length: 100 }, (_, index) => index + 1);
    for (const n of times) {
      await this.publisher.publish(
        `specific/subscribers/topic/${topicSegment}`,
        `Message #${n.toString()}`
      );
    }

    const token = await authenticate(this.url);
    const handler = new UNS(this.url, token);
    await handler.wait(7).then(() => {
      log.debug('Total msgs client1: ' + msgs1.length.toString());
      log.debug('Total msgs client2: ' + msgs2.length.toString());
      log.debug('Total msgs client3: ' + msgs3.length.toString());
      log.debug('Total msgs client4: ' + msgs4.length.toString());
      return;
    }); // wait an additional time so the system is aware of the topics and msgs (required)

    const res = await handler.getTopics();
    expect(res.status).to.equal(200);
    expect(handler.filterTopics(res.data.data.topics)).to.deep.include({
      topic: `specific/subscribers/topic/${topicSegment}`,
      msgCount: 100
    });

    expect(
      msgs1.length,
      'Client 1 did not receive correct total number of messages'
    ).to.equal(100);
    expect(
      msgs2.length,
      'Client 2 did not receive correct total number of messages'
    ).to.equal(100);
    expect(
      msgs3.length,
      'Client 3 did not receive correct total number of messages'
    ).to.equal(100);
    expect(
      msgs4.length,
      'Client 4 did not receive correct total number of messages'
    ).to.equal(100);
  });
}
