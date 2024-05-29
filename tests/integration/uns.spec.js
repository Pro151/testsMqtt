import * as chai from 'chai';
const expect = chai.expect;

import { authenticate } from '../../src/integration/handlers/keycloak.js';
import { UNS } from '../../src/integration/handlers/UNS.js';

export default function () {
  it('Should get namespaces', async function () {
    const token = await authenticate(this.url);
    const handler = new UNS(this.url, token);
    const res = await handler.getNamespace();
    expect(res.status).to.equal(200);
    expect(res.data.data.namespace).to.have.property('uns');
    expect(res.data.data.namespace).to.have.property('filters');
    expect(res.data.data.namespace).to.have.property('classes');
    expect(res.data.data.namespace).to.have.property('hierarchyCompiant');
    expect(res.data.data.namespace).to.have.property('hierarchyNonCompiant');
    expect(res.data.data.namespace.hierarchyCompiant).to.have.property('name');
    expect(res.data.data.namespace.hierarchyCompiant).to.have.property('path');
    expect(res.data.data.namespace.hierarchyCompiant).to.have.property('class');
    expect(res.data.data.namespace.hierarchyCompiant).to.have.property(
      'topics'
    );
    expect(res.data.data.namespace.hierarchyNonCompiant).to.have.property(
      'name'
    );
    expect(res.data.data.namespace.hierarchyNonCompiant).to.have.property(
      'path'
    );
    expect(res.data.data.namespace.hierarchyNonCompiant).to.have.property(
      'class'
    );
    expect(res.data.data.namespace.hierarchyNonCompiant).to.have.property(
      'topics'
    );
  });

  xit('Deprecated | Should get kafka pub filters', async function () {
    const token = await authenticate(this.url);
    const handler = new UNS(this.url, token);
    const res = await handler.getKafkaPubFilters();
    expect(res.status).to.equal(200);
    expect(res.data.data).to.have.property('kafka');
    expect(res.data.data.kafka).to.have.property('pubFilters');
    expect(res.data.data.kafka.pubFilters).to.have.lengthOf(0);
  });

  it('Should get namespace classes', async function () {
    const token = await authenticate(this.url);
    const handler = new UNS(this.url, token);
    const res = await handler.getNamespaceClasses();
    expect(res.status).to.equal(200);
    expect(res.data.data.namespace).to.have.property('classes');
    expect(res.data.data.namespace.classes[0].name).to.equal('enterprise');
    expect(res.data.data.namespace.classes[1].name).to.equal('site');
    expect(res.data.data.namespace.classes[2].name).to.equal('area');
    expect(res.data.data.namespace.classes[3].name).to.equal('productionunit');
    expect(res.data.data.namespace.classes[0]).to.have.property('name');
    expect(res.data.data.namespace.classes[0]).to.have.property('items');
    expect(res.data.data.namespace.classes[0]).to.have.property('minItems');
    expect(res.data.data.namespace.classes[0]).to.have.property('maxItems');
    expect(res.data.data.namespace.classes[0]).to.have.property('__typename');
    expect(res.data.data.namespace.classes[0].__typename).to.equal(
      'NamespaceClass'
    );
    expect(res.data.data.namespace.classes[0].maxItems).to.equal(1);
    expect(res.data.data.namespace.classes[1].maxItems).to.equal(10);
    expect(res.data.data.namespace.classes[2].maxItems).to.equal(10);
    expect(res.data.data.namespace.classes[3].maxItems).to.equal(0);
  });

  it('Should add rules to UNS structure | Namespace', async function () {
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

    // reset to default UNS structure
    return handler.namespaceUpdateRules(namespaceId);
  });

  it('Should rename UNS structure | Namespace', async function () {
    const defaultUNS = 'enterprise/site/area/productionunit';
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

    // reset to default Namespace
    const newNamespaceId = res.data.data.namespaceCreate.root.id;
    return handler.namespaceRename(newNamespaceId, defaultUNS);
  });

  it('Should get topic info', async function () {
    const token = await authenticate(this.url);
    const handler = new UNS(this.url, token);
    const res = await handler.getTopics();
    expect(handler.filterTopics(res.data.data.topics)).to.deep.include({
      topic: this.topic1,
      msgCount: 1
    });
  });

  it('Should remove topic', async function () {
    const token = await authenticate(this.url);
    const handler = new UNS(this.url, token);
    let res = await handler.getTopics();
    expect(handler.filterTopics(res.data.data.topics)).to.deep.include({
      topic: this.topic2,
      msgCount: 1
    });

    res = await handler.removeTopic(this.topic2);
    expect(res.status).to.equal(200);
    expect(res.data.data.topicRemove.topics[0].path).to.equal(this.topic2);
    expect(res.data.data.topicRemove.__typename).to.equal('TopicRemovePayload');
  });

  xit('Deprecated | Should associate Kafka bridge to a topic', async function () {
    const token = await authenticate(this.url);
    const handler = new UNS(this.url, token);
    let res = await handler.getTopics();
    expect(handler.filterTopics(res.data.data.topics)).to.deep.include({
      topic: this.topic3,
      msgCount: 1
    });

    res = await handler.kafkaUpdatePubFilters([
      this.topic1,
      `${this.topic3}/#`
    ]);
    expect(res.status).to.equal(200);
    expect(res.data.data).to.have.property('kafkaUpdatePubFilters');
    expect(res.data.data.kafkaUpdatePubFilters).to.have.property('filters');
    expect(res.data.data.kafkaUpdatePubFilters.filters).to.have.lengthOf(2);
    expect(res.data.data.kafkaUpdatePubFilters.filters).to.include.members([
      this.topic1,
      `${this.topic3}/#`
    ]);

    // reset filters to default
    return handler.kafkaUpdatePubFilters([]);
  });
}
