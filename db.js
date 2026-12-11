require("dotenv").config();
const { MongoClient } = require("mongodb");

const URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017";
const DB_NAME = process.env.MONGODB_DB_NAME || "Crypto";

const client = new MongoClient(URI, {
  serverSelectionTimeoutMS: 5000
});

let database;
let connectionPromise;

async function connectDB() {
  if (database) return database;

  if (!connectionPromise) {
    connectionPromise = client.connect()
      .then(() => {
        database = client.db(DB_NAME);
        console.log("Terhubung ke database MongoDB:", DB_NAME);
        return database;
      })
      .catch((error) => {
        connectionPromise = null;
        throw error;
      });
  }

  return connectionPromise;
}

async function closeDB() {
  if (connectionPromise) {
    try {
      await connectionPromise;
    } catch {
      // Tidak ada koneksi aktif yang perlu ditutup.
    }
  }
  await client.close();
  database = null;
  connectionPromise = null;
}

module.exports = { connectDB, closeDB, DB_NAME };
