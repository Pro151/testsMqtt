import * as chai from 'chai';
const expect = chai.expect;

import { authenticate } from '../../src/integration/handlers/keycloak.js';
import { Integrations } from '../../src/integration/handlers/Integrations.js';

export default function (type) {
  it('Should get Kafka connector details', async function () {
    const token = await authenticate(this.url);
    const handler = new Integrations(this.url, token);
    const res = await handler.getKafka();
    expect(res.status).to.equal(200);
    expect(res.data.data).to.have.property('kafka');
    expect(res.data.data.kafka).to.have.property('currentCfg');
    expect(res.data.data.kafka).to.have.property('status');
    expect(res.data.data.kafka).to.have.property('__typename');
    expect(res.data.data.kafka.status).to.have.property('active');
    expect(res.data.data.kafka.status.active).to.equal(false);
    expect(res.data.data.kafka.currentCfg).to.have.property('Name');
    expect(res.data.data.kafka.currentCfg).to.have.property('Enabled');
    expect(res.data.data.kafka.currentCfg.Enabled).to.equal(false);
    expect(res.data.data.kafka.currentCfg).to.have.property('Brokers');
    expect(res.data.data.kafka.currentCfg.Brokers).to.include('localhost:9092');
    expect(res.data.data.kafka.currentCfg).to.have.property('Balancer');
    expect(res.data.data.kafka.currentCfg.Balancer).to.equal('RoundRobin');
    expect(res.data.data.kafka.currentCfg).to.have.property('TopicsMapping');
    expect(res.data.data.kafka.currentCfg.TopicsMapping).to.deep.include({
      InTopic: '#',
      OutTopic: 'litmus',
      __typename: 'KafkaMappingItem'
    });
    expect(res.data.data.kafka.currentCfg).to.have.property('Username');
    expect(res.data.data.kafka.currentCfg.Username).to.equal('');
    expect(res.data.data.kafka.currentCfg).to.have.property('Password');
    expect(res.data.data.kafka.currentCfg.Password).to.equal('');
    expect(res.data.data.kafka.currentCfg).to.have.property('AuthMethod');
    expect(res.data.data.kafka.currentCfg.AuthMethod).to.equal('Plain');
    expect(res.data.data.kafka.currentCfg).to.have.property('RequireSsl');
    expect(res.data.data.kafka.currentCfg.RequireSsl).to.equal(false);
    expect(res.data.data.kafka.currentCfg).to.have.property('TrustedCaChain');
    expect(res.data.data.kafka.currentCfg.TrustedCaChain).to.equal(null);
    expect(res.data.data.kafka.currentCfg).to.have.property('Compression');
    expect(res.data.data.kafka.currentCfg.Compression).to.equal('Zstd');
    expect(res.data.data.kafka.currentCfg).to.have.property('RequiredAcks');
    expect(res.data.data.kafka.currentCfg.RequiredAcks).to.equal('Leader');
    expect(res.data.data.kafka.currentCfg).to.have.property('WriteTimeoutSec');
    expect(res.data.data.kafka.currentCfg.WriteTimeoutSec).to.equal(10);
    expect(res.data.data.kafka.currentCfg).to.have.property('__typename');
    expect(res.data.data.kafka.currentCfg.__typename).to.equal('KafkaCfg');
  });

  it('Should update Kafka connector', async function () {
    const token = await authenticate(this.url);
    const handler = new Integrations(this.url, token);
    const res = await handler.KafkaUpdateAndReconnect(
      false,
      ['kafka:9092'],
      'None',
      'test',
      'secret',
      true,
      'in',
      'out'
    );
    expect(res.status).to.equal(200);
    expect(res.data.data.kafkaUpdateAndReconnect.cfg.Brokers).to.include(
      'kafka:9092'
    );
    expect(res.data.data.kafkaUpdateAndReconnect.cfg.AuthMethod).to.equal(
      'None'
    );
    expect(res.data.data.kafkaUpdateAndReconnect.cfg.RequireSsl).to.equal(true);

    // reset to default state of Kafka Connector
    return handler.KafkaUpdateAndReconnect(false, ['localhost:9092'], 'Plain');
  });

  if (type !== 'static') {
    it('Should connect and check the status of Kafka connector - No auth', async function () {
      const token = await authenticate(this.url);
      const handler = new Integrations(this.url, token);
      let connected = false;

      /* eslint-disable no-unused-vars */
      for (const check of [1, 2, 3]) {
        if (connected === false) {
          const connect = await handler.KafkaUpdateAndReconnect(
            true,
            [`kafka:9092`],
            'None'
          );
          expect(connect.status).to.equal(200);
          await handler.wait(5); // allow system to connect to Kafka

          const active = await handler.getKafka();
          expect(active.status).to.equal(200);
          if (active.data.data.kafka.status.active === true) {
            connected = true;
            return;
          }
        }
      }

      expect(connected).to.equal(true);
      // reset to default state of Kafka Connector
      return handler.KafkaUpdateAndReconnect(
        false,
        ['localhost:9092'],
        'Plain'
      );
    });

    it('Should connect and check the status of Kafka connector - Plain auth', async function () {
      const token = await authenticate(this.url);
      const handler = new Integrations(this.url, token);
      let connected = false;

      /* eslint-disable no-unused-vars */
      for (const check of [1, 2, 3]) {
        if (connected === false) {
          const connect = await handler.KafkaUpdateAndReconnect(
            true,
            [`kafka:9093`],
            'Plain',
            'kafka',
            'secret'
          );
          expect(connect.status).to.equal(200);
          await handler.wait(5); // allow system to connect to Kafka

          const active = await handler.getKafka();
          expect(active.status).to.equal(200);
          if (active.data.data.kafka.status.active === true) {
            connected = true;
            return;
          }
        }
      }

      expect(connected).to.equal(true);
      // reset to default state of Kafka Connector
      return handler.KafkaUpdateAndReconnect(
        false,
        ['localhost:9092'],
        'Plain'
      );
    });
  } else {
    it('Should connect and check the status of remote Kafka connector - Plain auth', async function () {
      const token = await authenticate(this.url);
      const handler = new Integrations(this.url, token);
      let connected = false;

      /* eslint-disable no-unused-vars */
      for (const check of [1, 2, 3]) {
        if (connected === false) {
          const connect = await handler.KafkaUpdateAndReconnect(
            true,
            [process.env.KAFKA_URL],
            'Plain',
            process.env.KAFKA_USERNAME,
            process.env.KAFKA_PASSWORD,
            true,
            '#',
            process.env.KAFKA_TOPIC
          );
          expect(connect.status).to.equal(200);
          await handler.wait(10); // allow system to connect to Kafka

          const active = await handler.getKafka();
          expect(active.status).to.equal(200);
          if (active.data.data.kafka.status.active === true) {
            connected = true;
            return;
          }
        }
      }

      expect(connected).to.equal(true);
      // reset to default state of Kafka Connector
      return handler.KafkaUpdateAndReconnect(
        false,
        ['localhost:9092'],
        'Plain'
      );
    });
  }

  it('Should fail to connect to Kafka and error out', async function () {
    const token = await authenticate(this.url);
    const handler = new Integrations(this.url, token);
    const res = await handler.KafkaUpdateAndReconnect(
      true,
      ['host:9092'],
      'None'
    );
    expect(res.status).to.equal(200);
    expect(res.data).to.have.property('errors');

    // reset to default state of Kafka Connector
    return handler.KafkaUpdateAndReconnect(false, ['localhost:9092'], 'Plain');
  });
}
