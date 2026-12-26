// Stands in for mongodb-memory-server: the "server" is the emulated database in this process.
export const MongoMemoryServer = {
  async create() {
    return { getUri: (db = 'test') => `mongodb://emulated/${db}`, stop: async () => true };
  },
};
