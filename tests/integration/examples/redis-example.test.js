import ar from 'async-redis';
import tc from 'testcontainers';
import * as chai from 'chai';

const { createClient } = ar;
const { GenericContainer } = tc;
const { expect } = chai;

describe('@example - Redis', () => {
  let container;
  let redisClient;

  // Start Redis container and create Redis client before running tests
  before(async () => {
    container = await new GenericContainer('redis')
      .withExposedPorts(6379)
      .start();

    redisClient = createClient({
      host: container.getHost(),
      port: container.getMappedPort(6379)
    });
  });

  // Test case to set and get a value from Redis
  it('Push', async () => {
    await redisClient.set('key', 'val');
    expect(await redisClient.get('key')).to.equal('val');
  });

  // Test case to demonstrate a failing assertion intentionally
  xit('You shall not pass!', async () => {
    await redisClient.set('user', 'Almeid');
    expect(await redisClient.get('user')).to.equal('almeid'); // intentional typo
  });

  // Stop Redis client and container after tests
  after(async () => {
    await redisClient.quit();
    await container.stop();
  });
});
