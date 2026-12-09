import { MongoClient } from "mongodb";

const uri = process.env.MONGODB_URI;

if (!uri) {
  throw new Error("Please add your MONGODB_URI to .env.local");
}

const options = {
  maxPoolSize: 10,
  minPoolSize: 0,
  maxIdleTimeMS: 30_000,
  serverSelectionTimeoutMS: 5_000,
  socketTimeoutMS: 20_000,
};

export async function getMongoClient() {
  if (!globalThis._mongoClientPromise) {
    const client = new MongoClient(uri, options);
    globalThis._mongoClientPromise = client.connect().catch((err) => {
      // Clear failed promise so subsequent requests can retry cleanly
      globalThis._mongoClientPromise = null;
      throw err;
    });
  }

  return globalThis._mongoClientPromise;
}

const clientPromise = {
  then: (onFulfilled, onRejected) => getMongoClient().then(onFulfilled, onRejected),
};

export default clientPromise;