import { getMongoClient } from "./mongodb";

export async function getDb() {
  const client = await getMongoClient();
  return client.db(); // uses the database name from your MONGODB_URI
}