require("dotenv").config();
const express = require("express");
const { ObjectId } = require("mongodb");
const { connectDB, closeDB, DB_NAME } = require("./db");
const COLLECTIONS = require("./collections");
const aggregationRoutes = require("./routes/aggregations");

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));

// Field sensitif tidak dikirim melalui endpoint READ.
const SAFE_PROJECTION = {
  password_hash: 0,
  nomor_dokumen_terenkripsi: 0,
  nomor_rekening_terenkripsi: 0
};

function getCollectionConfig(name) {
  return Object.prototype.hasOwnProperty.call(COLLECTIONS, name) ? COLLECTIONS[name] : null;
}

function parseQueryValue(value) {
  if (value === "true") return true;
  if (value === "false") return false;
  if (value === "null") return null;
  return value;
}

function buildFilter(query) {
  const reserved = new Set(["limit", "skip", "page", "sortBy", "dir"]);
  const filter = {};

  for (const [key, value] of Object.entries(query)) {
    if (reserved.has(key)) continue;
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(key)) continue;
    if (typeof value === "string") filter[key] = parseQueryValue(value);
  }

  return filter;
}

function buildIdFilter(idField, id) {
  const filters = [{ [idField]: id }];
  if (ObjectId.isValid(id)) filters.push({ _id: new ObjectId(id) });
  return { $or: filters };
}

app.get("/", (req, res) => {
  res.status(200).json({
    status: "OK",
    aplikasi: "Exchange Crypto API",
    database: DB_NAME,
    total_collection: Object.keys(COLLECTIONS).length,
    endpoints: {
      health: "GET /api/health",
      resources: "GET /api/resources",
      dashboard: "GET /api/dashboard",
      crud: "GET, POST, PATCH, DELETE /api/:collection",
      aggregations: "GET /api/aggregations"
    }
  });
});

app.get("/api/health", async (req, res) => {
  try {
    const db = await connectDB();
    await db.command({ ping: 1 });
    res.status(200).json({ status: "OK", message: "MongoDB terhubung", database: DB_NAME });
  } catch (error) {
    res.status(500).json({ status: "ERROR", message: "Koneksi MongoDB gagal", error: error.message });
  }
});

app.get("/api/resources", (req, res) => {
  const resources = Object.entries(COLLECTIONS).map(([name, config]) => ({
    collection: name,
    entity: config.label,
    id_field: config.idField
  }));
  res.status(200).json({ database: DB_NAME, total_entitas: resources.length, resources });
});

app.get("/api/dashboard", async (req, res) => {
  try {
    const db = await connectDB();
    const data = await Promise.all(Object.entries(COLLECTIONS).map(async ([name, config]) => {
      const exists = await db.listCollections({ name }, { nameOnly: true }).hasNext();
      const total = exists ? await db.collection(name).countDocuments() : 0;
      return { collection: name, entity: config.label, total_dokumen: total, tersedia: exists };
    }));

    res.status(200).json({ database: DB_NAME, total_collection: data.length, total_dokumen: data.reduce((sum, item) => sum + item.total_dokumen, 0), data });
  } catch (error) {
    res.status(500).json({ message: "Gagal mengambil dashboard database", error: error.message });
  }
});

// Endpoint aggregation dipasang sebelum route collection dinamis.
app.use("/api/aggregations", aggregationRoutes);

// READ seluruh dokumen dalam collection, mendukung filter, sorting, dan pagination.
app.get("/api/:collection", async (req, res) => {
  const { collection } = req.params;
  if (collection === "aggregations") return res.status(404).json({ message: "Endpoint tidak ditemukan" });

  const config = getCollectionConfig(collection);
  if (!config) return res.status(404).json({ message: `Collection '${collection}' tidak terdaftar` });

  try {
    const db = await connectDB();
    const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 100, 1), 500);
    const skip = Math.max(Number.parseInt(req.query.skip, 10) || 0, 0);
    const sortBy = typeof req.query.sortBy === "string" && /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(req.query.sortBy)
      ? req.query.sortBy
      : config.idField;
    const direction = req.query.dir === "desc" ? -1 : 1;
    const filter = buildFilter(req.query);

    const data = await db.collection(collection)
      .find(filter, { projection: SAFE_PROJECTION })
      .sort({ [sortBy]: direction })
      .skip(skip)
      .limit(limit)
      .toArray();

    res.status(200).json({ collection, entity: config.label, total: data.length, limit, skip, data });
  } catch (error) {
    res.status(500).json({ message: `Gagal membaca collection ${collection}`, error: error.message });
  }
});

// READ satu dokumen berdasarkan ID bisnis atau MongoDB ObjectId.
app.get("/api/:collection/:id", async (req, res) => {
  const { collection, id } = req.params;
  const config = getCollectionConfig(collection);
  if (!config) return res.status(404).json({ message: `Collection '${collection}' tidak terdaftar` });

  try {
    const db = await connectDB();
    const data = await db.collection(collection).findOne(buildIdFilter(config.idField, id), { projection: SAFE_PROJECTION });
    if (!data) return res.status(404).json({ message: "Dokumen tidak ditemukan", collection, id });
    res.status(200).json({ collection, data });
  } catch (error) {
    res.status(500).json({ message: "Gagal membaca dokumen", error: error.message });
  }
});

// CREATE satu dokumen baru. ID bisnis wajib dicantumkan pada request body.
app.post("/api/:collection", async (req, res) => {
  const { collection } = req.params;
  const config = getCollectionConfig(collection);
  if (!config) return res.status(404).json({ message: `Collection '${collection}' tidak terdaftar` });
  if (!req.body || Array.isArray(req.body) || typeof req.body !== "object") {
    return res.status(400).json({ message: "Body harus berupa JSON object" });
  }
  if (!req.body[config.idField] || typeof req.body[config.idField] !== "string") {
    return res.status(400).json({ message: `Field '${config.idField}' wajib diisi sebagai string` });
  }
  if (req.body._id) return res.status(400).json({ message: "Field _id tidak perlu dikirim; MongoDB membuatnya otomatis" });

  try {
    const db = await connectDB();
    const col = db.collection(collection);
    const duplicate = await col.findOne({ [config.idField]: req.body[config.idField] }, { projection: { _id: 1 } });
    if (duplicate) return res.status(409).json({ message: `ID '${req.body[config.idField]}' sudah digunakan` });

    const document = { ...req.body };
    const result = await col.insertOne(document);
    const created = await col.findOne({ _id: result.insertedId }, { projection: SAFE_PROJECTION });
    res.status(201).json({ message: "Dokumen berhasil ditambahkan", insertedId: result.insertedId, data: created });
  } catch (error) {
    res.status(500).json({ message: "Gagal menambahkan dokumen", error: error.message });
  }
});

// UPDATE field dokumen berdasarkan ID bisnis atau MongoDB ObjectId.
app.patch("/api/:collection/:id", async (req, res) => {
  const { collection, id } = req.params;
  const config = getCollectionConfig(collection);
  if (!config) return res.status(404).json({ message: `Collection '${collection}' tidak terdaftar` });
  if (!req.body || Array.isArray(req.body) || typeof req.body !== "object" || Object.keys(req.body).length === 0) {
    return res.status(400).json({ message: "Body JSON tidak boleh kosong" });
  }
  if (req.body._id || Object.prototype.hasOwnProperty.call(req.body, config.idField)) {
    return res.status(400).json({ message: `Field _id dan ${config.idField} tidak dapat diubah` });
  }

  try {
    const db = await connectDB();
    const col = db.collection(collection);
    const result = await col.findOneAndUpdate(
      buildIdFilter(config.idField, id),
      { $set: req.body },
      { returnDocument: "after", projection: SAFE_PROJECTION }
    );
    if (!result) return res.status(404).json({ message: "Dokumen yang akan diperbarui tidak ditemukan", collection, id });
    res.status(200).json({ message: "Dokumen berhasil diperbarui", data: result });
  } catch (error) {
    res.status(500).json({ message: "Gagal memperbarui dokumen", error: error.message });
  }
});

// DELETE satu dokumen berdasarkan ID.
app.delete("/api/:collection/:id", async (req, res) => {
  const { collection, id } = req.params;
  const config = getCollectionConfig(collection);
  if (!config) return res.status(404).json({ message: `Collection '${collection}' tidak terdaftar` });

  try {
    const db = await connectDB();
    const result = await db.collection(collection).deleteOne(buildIdFilter(config.idField, id));
    if (result.deletedCount === 0) return res.status(404).json({ message: "Dokumen tidak ditemukan", collection, id });
    res.status(200).json({ message: "Dokumen berhasil dihapus", collection, id, deletedCount: result.deletedCount });
  } catch (error) {
    res.status(500).json({ message: "Gagal menghapus dokumen", error: error.message });
  }
});

// Contoh operasi array $push, mengikuti pola operasi pada proyek Usaha Studio Music.
app.patch("/api/pengguna/:id/push-aset-favorit", async (req, res) => {
  const simbol = typeof req.body.simbol === "string" && req.body.simbol.trim()
    ? req.body.simbol.trim().toUpperCase()
    : "DOGE";

  try {
    const db = await connectDB();
    const col = db.collection("pengguna");
    const result = await col.updateOne(
      { id_pengguna: req.params.id },
      { $push: { aset_favorit: simbol } }
    );
    if (result.matchedCount === 0) return res.status(404).json({ message: "Pengguna tidak ditemukan", id: req.params.id });
    const updated = await col.findOne({ id_pengguna: req.params.id }, { projection: SAFE_PROJECTION });
    res.status(200).json({ message: "Berhasil menjalankan $push pada aset_favorit", data: updated });
  } catch (error) {
    res.status(500).json({ message: "Gagal menjalankan operasi $push", error: error.message });
  }
});

app.use((req, res) => {
  res.status(404).json({ message: "Endpoint tidak ditemukan", path: req.originalUrl });
});

async function startServer() {
  try {
    await connectDB();
    const server = app.listen(PORT, () => {
      console.log(`Server Exchange Crypto berjalan di http://localhost:${PORT}`);
      console.log(`Database aktif: ${DB_NAME}`);
      console.log(`Total collection terdaftar: ${Object.keys(COLLECTIONS).length}`);
    });

    const shutdown = async () => {
      console.log("Menutup server dan koneksi MongoDB...");
      server.close(async () => {
        await closeDB();
        process.exit(0);
      });
    };

    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
  } catch (error) {
    console.error("Gagal menjalankan aplikasi:", error.message);
    process.exit(1);
  }
}

startServer();
