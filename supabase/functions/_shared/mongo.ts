import { MongoClient, type Db } from 'npm:mongodb@6';

let cachedClient: MongoClient | null = null;
let indexesEnsured = false;

export async function getMongoDb(): Promise<Db> {
  if (!cachedClient) {
    const uri = Deno.env.get('MONGODB_URI');
    if (!uri) {
      throw new Error('MONGODB_URI secret is not configured');
    }
    cachedClient = new MongoClient(uri);
    await cachedClient.connect();
  }

  const dbName = Deno.env.get('MONGODB_DB_NAME') || 'meety';
  const db = cachedClient.db(dbName);

  if (!indexesEnsured) {
    indexesEnsured = true;
    await Promise.all([
      db
        .collection('profiles')
        .createIndex({ username: 1 }, { unique: true, sparse: true }),
      db
        .collection('contacts')
        .createIndex({ ownerId: 1, contactId: 1 }, { unique: true }),
      db
        .collection('conversations')
        .createIndex({ directPairKey: 1 }, { unique: true, sparse: true }),
      db
        .collection('conversations')
        .createIndex({ memberIds: 1, lastMessageAt: -1 }),
      db
        .collection('messages')
        .createIndex({ conversationId: 1, createdAt: -1 }),
      db.collection('messages').createIndex(
        { conversationId: 1, senderId: 1, clientId: 1 },
        { unique: true, sparse: true },
      ),
      db.collection('invites').createIndex({ code: 1 }, { unique: true }),
    ]);
  }

  return db;
}
