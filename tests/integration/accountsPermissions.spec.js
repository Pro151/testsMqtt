import * as chai from 'chai';
const expect = chai.expect;

import { unwrap } from '../../src/pages/construct/helper.js';

export default function () {
  it('Should add Publish permission #C3584059', async function () {
    const topic = unwrap('topic{topic_randint}');
    const res = await this.handler.accountAddRules(this.id, topic, 'publish');
    expect(res.status).to.equal(200);
    expect(res.data.data.accountAddRules.account.rules.length).to.equal(1);
    expect(
      this.handler.filterRules(res.data.data.accountAddRules.account.rules)
    ).to.deep.include({ topic: topic, permission: 'Pub' });
  });

  it('Should add Subscribe permission #C3584060', async function () {
    const topic = unwrap('topic{topic_randint}');
    const res = await this.handler.accountAddRules(this.id, topic, 'subscribe');
    expect(res.status).to.equal(200);
    expect(res.data.data.accountAddRules.account.rules.length).to.equal(2);
    expect(
      this.handler.filterRules(res.data.data.accountAddRules.account.rules)
    ).to.deep.include({ topic: topic, permission: 'Sub' });
  });

  it('Should add Publish & Subscribe permission #C3584061', async function () {
    const topic = unwrap('topic{topic_randint}');
    const res = await this.handler.accountAddRules(
      this.id,
      topic,
      'publishSubscribe'
    );
    expect(res.status).to.equal(200);
    expect(res.data.data.accountAddRules.account.rules.length).to.equal(3);
    expect(
      this.handler.filterRules(res.data.data.accountAddRules.account.rules)
    ).to.deep.include({ topic: topic, permission: 'PubSub' });
  });

  it('Should add Deny permission #C3584062', async function () {
    const topic = unwrap('topic{topic_randint}');
    const res = await this.handler.accountAddRules(this.id, topic, 'deny');
    expect(res.status).to.equal(200);
    expect(res.data.data.accountAddRules.account.rules.length).to.equal(4);
    expect(
      this.handler.filterRules(res.data.data.accountAddRules.account.rules)
    ).to.deep.include({ topic: topic, permission: 'Deny' });
  });

  it('Should remove account rule #C3584065', async function () {
    const topic = unwrap('topic{topic_randint}');
    let res = await this.handler.accountAddRules(this.id, topic, 'publish');
    expect(res.status).to.equal(200);
    const rid = this.handler.getRuleID(
      res.data.data.accountAddRules.account.rules,
      topic
    );
    expect(
      this.handler.filterRules(res.data.data.accountAddRules.account.rules)
    ).to.deep.include({ topic: topic, permission: 'Pub' });
    res = await this.handler.accountRemoveRules(this.id, [rid]);
    expect(
      this.handler.filterRules(res.data.data.accountRemoveRules.account.rules)
    ).not.to.deep.include({ topic: topic, permission: 'Pub' });
  });

  it('Should update account rule #C3584064', async function () {
    const topic = unwrap('topic{topic_randint}');
    let res = await this.handler.accountAddRules(this.id, topic, 'subscribe');
    expect(res.status).to.equal(200);
    const rid = this.handler.getRuleID(
      res.data.data.accountAddRules.account.rules,
      topic
    );
    expect(
      this.handler.filterRules(res.data.data.accountAddRules.account.rules)
    ).to.deep.include({ topic: topic, permission: 'Sub' });
    res = await this.handler.accountUpdateRules(this.id, [
      { id: rid, path: topic, perm: 'Deny' }
    ]);
    expect(
      this.handler.filterRules(res.data.data.accountUpdateRules.account.rules)
    ).to.deep.include({ topic: topic, permission: 'Deny' });
  });
}
