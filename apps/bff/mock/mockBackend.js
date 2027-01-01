/**
 * BACKEND TIRUAN, hanya untuk mengetes tampilan OS-2. Tidak ada file yang benar-benar diimpor.
 * Jalankan sebagai pengganti uvicorn: node mock/mockBackend.js
 */
const express = require("express");
const app = express();
app.use(express.json({ limit: "5mb" }));
const jobs = new Map();
const FILES_PER_SECOND = 3;

app.get("/activities", (req, res) => res.json([{ id: "mock-1", title: "Aktivitas MOCK (uji coba)" }]));

app.post("/media/import", (req, res) => {
  const job_id = `mock-${Date.now()}`;
  jobs.set(job_id, { total: req.body.files.length, start: Date.now() });
  console.log(`[MOCK] ${job_id}: ${req.body.files.length} file`);
  res.status(202).json({ job_id });
});

app.get("/jobs/:id", (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job) return res.status(404).json({ code: "JOB_NOT_FOUND", message: "Job tidak ditemukan" });
  const done = Math.min(job.total, Math.floor(((Date.now() - job.start) / 1000) * FILES_PER_SECOND));
  res.json({ job_id: req.params.id, status: done === job.total ? "completed" : "running", progress: { total: job.total, done } });
});

app.listen(8000, "127.0.0.1", () => console.log("MOCK backend (bukan asli) di http://127.0.0.1:8000"));
