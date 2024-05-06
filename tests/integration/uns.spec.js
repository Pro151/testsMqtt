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
    expect(res.data.data.namespace.classes[0]).to.have.property('name');
    expect(res.data.data.namespace.classes[0]).to.have.property('items');
    expect(res.data.data.namespace.classes[0]).to.have.property('minItems');
    expect(res.data.data.namespace.classes[0]).to.have.property('maxItems');
    expect(res.data.data.namespace.classes[0].name).to.equal('enterprise');
    expect(res.data.data.namespace.classes[1].name).to.equal('site');
    expect(res.data.data.namespace.classes[2].name).to.equal('area');
    expect(res.data.data.namespace.classes[3].name).to.equal('productionunit');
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

  xit('Should get namespace classes', async function () {});

  it('Should get kafka pub filters', async function () {
    const token = await authenticate(this.url);
    const handler = new UNS(this.url, token);
    const res = await handler.getKafkaPubFilters();
    expect(res.status).to.equal(200);
    expect(res.data.data).to.have.property('kafka');
    expect(res.data.data.kafka).to.have.property('pubFilters');
    expect(res.data.data.kafka.pubFilters).to.have.lengthOf(0);
  });
}
