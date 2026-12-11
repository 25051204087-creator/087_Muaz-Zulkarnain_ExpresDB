require("dotenv").config();
const { connectDB, closeDB, DB_NAME } = require("../db");
const COLLECTIONS = require("../collections");

async function checkCollections() {
  try {
    const db = await connectDB();
    const existing = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((item) => item.name));
    const names = Object.keys(COLLECTIONS);
    let found = 0;

    console.log(`\nMemeriksa database: ${DB_NAME}\n`);
    for (const name of names) {
      const ok = existing.has(name);
      if (ok) found += 1;
      console.log(`${ok ? "[ADA]" : "[BELUM ADA]"} ${name}`);
    }

    console.log(`\nCollection ditemukan: ${found}/${names.length}`);
    if (found !== names.length) {
      console.log("Catatan: script ini hanya memeriksa collection dan tidak membuat atau menghapus data.");
      process.exitCode = 1;
    } else {
      console.log("Semua 16 collection utama tersedia.");
    }
  } catch (error) {
    console.error("Pemeriksaan database gagal:", error.message);
    process.exitCode = 1;
  } finally {
    await closeDB();
  }
}

checkCollections();
