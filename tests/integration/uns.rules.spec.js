import * as chai from 'chai';
const expect = chai.expect;

import { authenticate } from '../../src/integration/handlers/keycloak.js';
import { UNS } from '../../src/integration/handlers/UNS.js';

const topic = {
  msg: 'hello',
  default: 'enterprise/site/area/productionunit'
};

export default function () {
  it('Should add rules to the UNS structure #C3744649', async function () {
    const token = await authenticate(this.url);
    const handler = new UNS(this.url, token);
    let res = await handler.getNamespace();
    expect(res.status).to.equal(200);
    const namespaceId = res.data.data.namespace.id;
    res = await handler.namespaceUpdateRules(
      namespaceId,
      ['litmus'],
      ['toronto', 'santa-clara', 'san-jose'],
      ['areat', 'areasc', 'areasj', 'global']
    );
    expect(res.status).to.equal(200);
    await handler.wait(3);
    res = await handler.getNamespaceClasses();
    expect(res.status).to.equal(200);
    expect(res.data.data).to.have.property('namespace');
    expect(res.data.data.namespace).to.have.property('classes');
    expect(res.data.data.namespace.classes[0].items).to.have.lengthOf(1);
    expect(res.data.data.namespace.classes[0].items[0]).to.equal('litmus');
    expect(res.data.data.namespace.classes[1].items).to.have.lengthOf(3);
    expect(res.data.data.namespace.classes[1].items).to.include.members([
      'toronto',
      'santa-clara',
      'san-jose'
    ]);
    expect(res.data.data.namespace.classes[2].items).to.have.lengthOf(4);
    expect(res.data.data.namespace.classes[2].items).to.include.members([
      'areat',
      'areasc',
      'areasj',
      'global'
    ]);
    expect(res.data.data.namespace.classes[3].items).to.have.lengthOf(0);
  });

  it('Should rename UNS structure #C3744650', async function () {
    const newUNS = 'company/location/unit/productionunit';
    const token = await authenticate(this.url);
    const handler = new UNS(this.url, token);
    let res = await handler.getNamespace();
    expect(res.status).to.equal(200);
    const namespaceId = res.data.data.namespace.id;
    res = await handler.namespaceRename(namespaceId, newUNS);
    expect(res.status).to.equal(200);
    expect(res.data.data).to.have.property('namespaceDelete');
    expect(res.data.data.namespaceDelete.id).to.equal(namespaceId);
    expect(res.data.data).to.have.property('namespaceCreate');
    expect(res.data.data.namespaceCreate.root).to.have.property('id');
    expect(res.data.data.namespaceCreate.root).to.have.property('uns');
    expect(res.data.data.namespaceCreate.root.uns).to.equal(newUNS);
    expect(res.data.data.namespaceCreate.root).to.have.property(
      'hierarchyNonCompiant'
    );
    expect(res.data.data.namespaceCreate.root).to.have.property('classes');
  });

  it('Should check the default structure topics without rules #C3744651', async function () {
    const topicNames = {
      0: topic.default,
      1: 'enterprise',
      2: 'enterprise/site',
      3: 'enterprise/site/area'
    };
    const expectedValues = [
      { topicKey: 0, val: 'NonUNS' },
      { topicKey: 1, val: 'NonUNS' },
      { topicKey: 2, val: 'NonUNS' },
      { topicKey: 3, val: 'NonUNS' }
    ];

    const token = await authenticate(this.url);
    const handler = new UNS(this.url, token);

    await this.mqttClient.publish(topicNames[0], topic.msg);
    await this.mqttClient.publish(topicNames[1], topic.msg);
    await this.mqttClient.publish(topicNames[2], topic.msg);
    await this.mqttClient.publish(topicNames[3], topic.msg);

    await handler.wait(5);

    const ns = await handler.getNamespace();
    expect(ns.data.data.namespace).to.have.property('uns');
    expect(ns.data.data.namespace.uns).to.equal(topicNames[0]);

    const topics = await handler.getTopics();
    const remoteState = handler.filterTopicsStructure(topics.data.data.topics);

    expectedValues.forEach(({ topicKey, val }) => {
      expect(remoteState).to.deep.include({
        topic: topicNames[topicKey],
        UNS: val
      });
    });
  });

  it('Should check changed structure topics without rules #C3744652', async function () {
    const changeUNS = 'change/change/change/change';
    const topicNames = {
      0: 'enterprise/site/area/change',
      1: 'enterprise/site/change/productionunit',
      2: 'enterprise/change/area/productionunit',
      3: 'change/site/area/productionunit',
      4: 'change'
    };
    const expectedValues = [
      { topicKey: 0, val: 'NonUNS' },
      { topicKey: 1, val: 'NonUNS' },
      { topicKey: 2, val: 'NonUNS' },
      { topicKey: 3, val: 'NonUNS' },
      { topicKey: 4, val: 'NonUNS' }
    ];

    await this.mqttClient.publish(topicNames[0], topic.msg);
    await this.mqttClient.publish(topicNames[1], topic.msg);
    await this.mqttClient.publish(topicNames[2], topic.msg);
    await this.mqttClient.publish(topicNames[3], topic.msg);
    await this.mqttClient.publish(topicNames[4], topic.msg);

    const token = await authenticate(this.url);
    const handler = new UNS(this.url, token);
    await handler.wait(3);

    let ns = await handler.getNamespace();
    ns = await handler.namespaceRename(ns.data.data.namespace.id, changeUNS);
    expect(ns.data.data.namespaceCreate).to.have.property('root');
    expect(ns.data.data.namespaceCreate.root.uns).to.equal(changeUNS);
    await handler.wait(2);

    const topics = await handler.getTopics();
    const remoteState = handler.filterTopicsStructure(topics.data.data.topics);

    expectedValues.forEach(({ topicKey, val }) => {
      expect(remoteState).to.deep.include({
        topic: topicNames[topicKey],
        UNS: val
      });
    });
  });

  it('Should apply FIRST level rule to the default structure and check the topics #C3744653', async function () {
    const topicNames = {
      0: 'company/site/area/productionunit',
      1: 'company',
      2: 'company/2ndlevel',
      3: 'company/something/3rdlevel',
      4: 'company/1/2/3',
      5: 'company/site/area/3',
      6: 'company/site/2/productionunit',
      7: 'company/1/area/productionunit',
      8: topic.default
    };
    const expectedValues = [
      { topicKey: 0, val: 'UNS' },
      // { topicKey: 1, val: 'UNS' }, // Ignore until IDE-165 is resolved
      { topicKey: 2, val: 'UNS' },
      { topicKey: 3, val: 'UNS' },
      { topicKey: 4, val: 'UNS' },
      { topicKey: 5, val: 'UNS' },
      { topicKey: 6, val: 'UNS' },
      { topicKey: 7, val: 'UNS' },
      { topicKey: 8, val: 'NonUNS' }
    ];

    await this.mqttClient.publish(topicNames[0], topic.msg);
    await this.mqttClient.publish(topicNames[1], topic.msg);
    await this.mqttClient.publish(topicNames[2], topic.msg);
    await this.mqttClient.publish(topicNames[3], topic.msg);
    await this.mqttClient.publish(topicNames[4], topic.msg);
    await this.mqttClient.publish(topicNames[5], topic.msg);
    await this.mqttClient.publish(topicNames[6], topic.msg);
    await this.mqttClient.publish(topicNames[7], topic.msg);
    await this.mqttClient.publish(topicNames[8], topic.msg);

    const token = await authenticate(this.url);
    const handler = new UNS(this.url, token);
    await handler.wait(2);

    let ns = await handler.getNamespace();
    await handler.namespaceUpdateRules(ns.data.data.namespace.id, ['company']);
    await handler.wait(3);

    const topics = await handler.getTopics();
    const remoteState = handler.filterTopicsStructure(topics.data.data.topics);

    expectedValues.forEach(({ topicKey, val }) => {
      expect(remoteState).to.deep.include({
        topic: topicNames[topicKey],
        UNS: val
      });
    });
  });

  it('Should apply SECOND level rules to the default structure and check the topics #C3744654', async function () {
    const topicNames = {
      0: 'one',
      1: 'one/one',
      2: 'any/two',
      3: 'something/two/three',
      4: 'enterprise/two/area/unit',
      5: 'topic/three/any/something',
      6: 'company/four/area',
      7: '/five/2/productionunit',
      8: 'six/six/six/six',
      9: 'topic/seven/any/eight',
      10: 'any/eight/any/',
      11: 'nine/nine/nine/',
      12: 'zero/ten/zero',
      13: 'one/zero/two'
    };
    const expectedValues = [
      { topicKey: 0, val: 'NonUNS' },
      // { topicKey: 1, val: 'UNS' }, // Ignore until IDE-165 is resolved
      // { topicKey: 2, val: 'UNS' }, // Ignore until IDE-165 is resolved
      { topicKey: 3, val: 'UNS' },
      { topicKey: 4, val: 'UNS' },
      { topicKey: 5, val: 'UNS' },
      { topicKey: 6, val: 'UNS' },
      { topicKey: 7, val: 'UNS' },
      { topicKey: 8, val: 'UNS' },
      { topicKey: 9, val: 'UNS' },
      { topicKey: 10, val: 'UNS' },
      { topicKey: 11, val: 'UNS' },
      { topicKey: 12, val: 'UNS' },
      { topicKey: 13, val: 'NonUNS' }
    ];

    await this.mqttClient.publish(topicNames[0], topic.msg);
    await this.mqttClient.publish(topicNames[1], topic.msg);
    await this.mqttClient.publish(topicNames[2], topic.msg);
    await this.mqttClient.publish(topicNames[3], topic.msg);
    await this.mqttClient.publish(topicNames[4], topic.msg);
    await this.mqttClient.publish(topicNames[5], topic.msg);
    await this.mqttClient.publish(topicNames[6], topic.msg);
    await this.mqttClient.publish(topicNames[7], topic.msg);
    await this.mqttClient.publish(topicNames[8], topic.msg);
    await this.mqttClient.publish(topicNames[9], topic.msg);
    await this.mqttClient.publish(topicNames[10], topic.msg);
    await this.mqttClient.publish(topicNames[11], topic.msg);
    await this.mqttClient.publish(topicNames[12], topic.msg);
    await this.mqttClient.publish(topicNames[13], topic.msg);

    const token = await authenticate(this.url);
    const handler = new UNS(this.url, token);
    await handler.wait(3);

    let ns = await handler.getNamespace();
    await handler.namespaceUpdateRules(
      ns.data.data.namespace.id,
      [],
      [
        'one',
        'two',
        'three',
        'four',
        'five',
        'six',
        'seven',
        'eight',
        'nine',
        'ten'
      ],
      []
    );
    await handler.wait(3);

    const topics = await handler.getTopics();
    const remoteState = handler.filterTopicsStructure(topics.data.data.topics);

    expectedValues.forEach(({ topicKey, val }) => {
      expect(remoteState).to.deep.include({
        topic: topicNames[topicKey],
        UNS: val
      });
    });
  });

  it('Should apply THIRD level rules to the default structure and check the topics #C3744655', async function () {
    const topicNames = {
      0: 'apple',
      1: 'one/two/banana',
      2: 'any/two/kiwi/lemon',
      3: '/some/mango',
      4: '//orange/something',
      5: '//lemon',
      6: 'plum/plum/2/plum',
      7: 'cherry/cherry/cherry/cherry',
      8: 'topic/seven/grape/eight',
      9: 'any/eight/peach/',
      10: topic.default
    };
    const expectedValues = [
      { topicKey: 0, val: 'NonUNS' },
      // { topicKey: 1, val: 'UNS' }, // Ignore until IDE-165 is resolved
      { topicKey: 2, val: 'UNS' },
      // { topicKey: 3, val: 'UNS' }, // Ignore until IDE-165 is resolved
      { topicKey: 4, val: 'UNS' },
      // { topicKey: 5, val: 'UNS' }, // Ignore until IDE-165 is resolved
      { topicKey: 6, val: 'NonUNS' },
      { topicKey: 7, val: 'UNS' },
      { topicKey: 8, val: 'UNS' },
      { topicKey: 9, val: 'UNS' },
      { topicKey: 10, val: 'NonUNS' }
    ];

    await this.mqttClient.publish(topicNames[0], topic.msg);
    await this.mqttClient.publish(topicNames[2], topic.msg);
    await this.mqttClient.publish(topicNames[3], topic.msg);
    await this.mqttClient.publish(topicNames[4], topic.msg);
    await this.mqttClient.publish(topicNames[5], topic.msg);
    await this.mqttClient.publish(topicNames[6], topic.msg);
    await this.mqttClient.publish(topicNames[7], topic.msg);
    await this.mqttClient.publish(topicNames[8], topic.msg);
    await this.mqttClient.publish(topicNames[9], topic.msg);
    await this.mqttClient.publish(topicNames[10], topic.msg);

    const token = await authenticate(this.url);
    const handler = new UNS(this.url, token);
    await handler.wait(3);

    let ns = await handler.getNamespace();
    await handler.namespaceUpdateRules(
      ns.data.data.namespace.id,
      [],
      [],
      [
        'apple',
        'orange',
        'lemon',
        'plum',
        'peach',
        'grape',
        'cherry',
        'banana',
        'kiwi',
        'mango'
      ]
    );
    await handler.wait(3);

    const topics = await handler.getTopics();
    const remoteState = handler.filterTopicsStructure(topics.data.data.topics);

    expectedValues.forEach(({ topicKey, val }) => {
      expect(remoteState).to.deep.include({
        topic: topicNames[topicKey],
        UNS: val
      });
    });
  });

  it('Should apply ALL levels rules to the changed/expanded structure and check the topics #C3744656', async function () {
    const newUNS = 'new/structure/levels/created/for/testing';
    const topicNames = {
      0: 'test',
      1: 'test/test',
      2: 'test/mocha/any',
      3: 'test/nodejs',
      4: 'test/nodejs/topic',
      5: 'test/docker',
      6: 'test/docker/topic',
      7: 'test/mocha',
      8: 'test/mocha/topic',
      9: 'test/docker/test',
      10: 'test/mocha/default',
      11: 'test/nodejs/changed',
      12: 'test/docker/expanded',
      13: 'test/docker/default/topic',
      14: 'test/mocha/changed/expanded/default',
      15: 'test/nodejs/default/test/nodejs',
      16: 'random/check/for/topic/complience',
      17: newUNS
    };
    const expectedValues = [
      // { topicKey: 0, val: 'UNS' }, // Ignore until IDE-165 is resolved
      { topicKey: 1, val: 'NonUNS' },
      { topicKey: 2, val: 'NonUNS' },
      // { topicKey: 3, val: 'UNS' }, // Ignore until IDE-165 is resolved
      { topicKey: 4, val: 'NonUNS' },
      // { topicKey: 5, val: 'UNS' }, // Ignore until IDE-165 is resolved
      { topicKey: 6, val: 'NonUNS' },
      // { topicKey: 7, val: 'UNS' }, // Ignore until IDE-165 is resolved
      { topicKey: 8, val: 'NonUNS' },
      { topicKey: 9, val: 'NonUNS' },
      // { topicKey: 10, val: 'UNS' }, // Ignore until IDE-165 is resolved
      // { topicKey: 11, val: 'UNS' }, // Ignore until IDE-165 is resolved
      // { topicKey: 12, val: 'UNS' }, // Ignore until IDE-165 is resolved
      { topicKey: 13, val: 'UNS' },
      { topicKey: 14, val: 'UNS' },
      { topicKey: 15, val: 'UNS' },
      { topicKey: 16, val: 'NonUNS' },
      { topicKey: 17, val: 'NonUNS' }
    ];

    await this.mqttClient.publish(topicNames[0], topic.msg);
    await this.mqttClient.publish(topicNames[1], topic.msg);
    await this.mqttClient.publish(topicNames[2], topic.msg);
    await this.mqttClient.publish(topicNames[3], topic.msg);
    await this.mqttClient.publish(topicNames[4], topic.msg);
    await this.mqttClient.publish(topicNames[5], topic.msg);
    await this.mqttClient.publish(topicNames[6], topic.msg);
    await this.mqttClient.publish(topicNames[7], topic.msg);
    await this.mqttClient.publish(topicNames[8], topic.msg);
    await this.mqttClient.publish(topicNames[9], topic.msg);
    await this.mqttClient.publish(topicNames[10], topic.msg);
    await this.mqttClient.publish(topicNames[11], topic.msg);
    await this.mqttClient.publish(topicNames[12], topic.msg);
    await this.mqttClient.publish(topicNames[13], topic.msg);
    await this.mqttClient.publish(topicNames[14], topic.msg);
    await this.mqttClient.publish(topicNames[15], topic.msg);
    await this.mqttClient.publish(topicNames[16], topic.msg);
    await this.mqttClient.publish(newUNS, topic.msg);
    const token = await authenticate(this.url);
    const handler = new UNS(this.url, token);
    await handler.wait(3);

    let ns = await handler.getNamespace();
    ns = await handler.namespaceRename(ns.data.data.namespace.id, newUNS);
    await handler.wait(2);
    await handler.namespaceUpdateRules(
      ns.data.data.namespaceCreate.root.id,
      ['test'],
      ['nodejs', 'docker', 'mocha'],
      ['default', 'changed', 'expanded']
    );
    await handler.wait(3);

    const topics = await handler.getTopics();
    const remoteState = handler.filterTopicsStructure(topics.data.data.topics);

    expectedValues.forEach(({ topicKey, val }) => {
      expect(remoteState).to.deep.include({
        topic: topicNames[topicKey],
        UNS: val
      });
    });
  });
}
