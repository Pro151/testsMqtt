import * as chai from 'chai';
const expect = chai.expect;

import { authenticate } from '../../src/integration/handlers/keycloak.js';
import { UNS } from '../../src/integration/handlers/UNS.js';

export default function () {
  it('Should get namespace #C3744511', async function () {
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

  it('Should get namespace classes #C3744512', async function () {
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

  it('Should get topic info #C3744513', async function () {
    const token = await authenticate(this.url);
    const handler = new UNS(this.url, token);
    const res = await handler.getTopics();
    expect(handler.filterTopics(res.data.data.topics)).to.deep.include({
      topic: this.topic1,
      msgCount: 1
    });
  });

  it('Should remove topic #C3584074', async function () {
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
}
