const express = require("express");
const router = express.Router();
const { connectDB } = require("../db");

//Menghitung jumlah pengguna berdasarkan peran
router.get("/pengguna-peran", async (req, res) => {
  try {
    const db = await connectDB();
    const data = await db.collection("pengguna").aggregate([
      {
        $group: {
          _id: "$peran",
          total_pengguna: { $sum: 1 }
        }
      },
      {
        $project: {
          _id: 0,
          peran: "$_id",
          total_pengguna: 1
        }
      },
      { $sort: { total_pengguna: -1 } }
    ]).toArray();

    res.status(200).json({ message: "Aggregation pengguna berdasarkan peran berhasil", total: data.length, data });
  } catch (error) {
    res.status(500).json({ message: "Gagal menjalankan aggregation pengguna", error: error.message });
  }
});

// Mengelompokkan pesanan berdasarkan status_order
router.get("/pesanan-status", async (req, res) => {
  try {
    const db = await connectDB();
    const data = await db.collection("pesanan").aggregate([
      {
        $group: {
          _id: "$status_order",
          total_pesanan: { $sum: 1 },
          total_jumlah_aset: { $sum: "$jumlah_aset" }
        }
      },
      {
        $project: {
          _id: 0,
          status_order: "$_id",
          total_pesanan: 1,
          total_jumlah_aset: 1
        }
      },
      { $sort: { total_pesanan: -1 } }
    ]).toArray();

    res.status(200).json({ message: "Aggregation pesanan berdasarkan status berhasil", total: data.length, data });
  } catch (error) {
    res.status(500).json({ message: "Gagal menjalankan aggregation pesanan", error: error.message });
  }
});

//Menghitung ringkasan transaksi perdagangan
router.get("/transaksi-ringkasan", async (req, res) => {
  try {
    const db = await connectDB();
    const data = await db.collection("transaksi_perdagangan").aggregate([
      {
        $group: {
          _id: null,
          total_transaksi: { $sum: 1 },
          total_nilai_transaksi: { $sum: "$nilai_transaksi" },
          total_jumlah_eksekusi: { $sum: "$jumlah_eksekusi" }
        }
      },
      {
        $project: {
          _id: 0,
          total_transaksi: 1,
          total_nilai_transaksi: 1,
          total_jumlah_eksekusi: 1
        }
      }
    ]).toArray();

    res.status(200).json({ message: "Aggregation ringkasan transaksi berhasil", data: data[0] || {
      total_transaksi: 0,
      total_nilai_transaksi: 0,
      total_jumlah_eksekusi: 0
    } });
  } catch (error) {
    res.status(500).json({ message: "Gagal menjalankan aggregation transaksi", error: error.message });
  }
});

// Menjumlahkan saldo dompet berdasarkan aset
router.get("/saldo-aset", async (req, res) => {
  try {
    const db = await connectDB();
    const data = await db.collection("dompet").aggregate([
      {
        $group: {
          _id: "$id_aset",
          total_saldo_tersedia: { $sum: "$saldo_tersedia" },
          total_saldo_terkunci: { $sum: "$saldo_terkunci" },
          total_dompet: { $sum: 1 }
        }
      },
      {
        $project: {
          _id: 0,
          id_aset: "$_id",
          total_saldo_tersedia: 1,
          total_saldo_terkunci: 1,
          total_dompet: 1
        }
      },
      { $sort: { total_saldo_tersedia: -1 } }
    ]).toArray();

    res.status(200).json({ message: "Aggregation saldo dompet berdasarkan aset berhasil", total: data.length, data });
  } catch (error) {
    res.status(500).json({ message: "Gagal menjalankan aggregation dompet", error: error.message });
  }
});

module.exports = router;
