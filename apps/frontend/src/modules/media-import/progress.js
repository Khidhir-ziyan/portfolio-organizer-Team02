/**
 * OS-2 (progress bar): kirim import, lalu polling status job secara async.
 * State disimpan di level modul, jadi tetap ada walaupun user pindah tab.
 */
import { apiGet, apiPost } from "../../shared/api.js";

const POLL_MS = 800; // SPEC §6: polling tiap 500 ms - 1 detik
const FINISHED = ["completed", "failed", "cancelled"];
const LABELS = {
  queued: "Menunggu antrean", running: "Sedang diimpor",
  completed: "Selesai", failed: "Gagal", cancelled: "Dibatalkan",
};

let state = { jobId: null, job: null, percent: 0, text: "", busy: false, connectionLost: false };
let view = null; // elemen di layar yang sedang tampil
const listeners = new Set();

// Dipakai bersama oleh Cancel & Summary: job ID dan hasil job dari satu polling yang sama.
export const getState = () => ({ ...state });
export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function render() {
  if (!view) return;
  view.retry.hidden = !state.connectionLost;
  view.bar.hidden = !state.jobId;
  view.bar.value = state.percent;
  view.text.textContent = state.text;
  view.onChange();
}

function update(changes) {
  state = { ...state, ...changes };
  render();
  listeners.forEach((listener) => listener(getState()));
}

// Draft API memakai {total, done}, Issue #2 memakai angka 0-100. Keduanya diterima.
export function toPercent(progress) {
  let value = progress;
  if (typeof progress !== "number") {
    value = progress?.total ? (progress.done / progress.total) * 100 : 0;
  }
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
}

async function poll(jobId, errors = 0) {
  try {
    const job = await apiGet(`/media/jobs/${jobId}`);
    if (job.notImplemented) throw new Error("Endpoint status job belum tersedia");
    const percent = toPercent(job.progress);
    const count = job.progress?.total ? ` (${job.progress.done}/${job.progress.total} file)` : "";
    const finished = FINISHED.includes(job.status);
    update({ job, percent, busy: !finished, connectionLost: false, text: `${LABELS[job.status] || job.status}: ${percent}%${count}` });
    if (!finished) setTimeout(() => poll(jobId), POLL_MS);
  } catch (error) {
    if (errors < 3) {
      setTimeout(() => poll(jobId, errors + 1), POLL_MS);
    } else {
      // Job di backend bisa saja masih jalan: job ID disimpan dan import baru tetap terkunci.
      update({
        connectionLost: true,
        text: `Koneksi bermasalah, status belum bisa diambil: ${error.message}`,
      });
    }
  }
}

// Lanjutkan polling job yang sama setelah koneksi bermasalah.
export function retryPolling() {
  if (!state.connectionLost) return; // cegah dua polling berjalan bersamaan
  update({ connectionLost: false, text: "Menghubungkan ulang..." });
  poll(state.jobId);
}

export async function startImport(activityId, files) {
  if (state.busy) return;
  update({ jobId: null, job: null, percent: 0, busy: true, text: "Mengirim daftar file..." });
  try {
    const result = await apiPost("/media/import", {
      activity_id: activityId,
      files: files.map((file) => ({ path: window.portfolioOrganizer.getFilePath(file) })),
    });
    if (!result.job_id) throw new Error(result.message || "Job ID tidak diterima");
    update({ jobId: result.job_id, text: "Menunggu antrean: 0%" });
    poll(result.job_id);
  } catch (error) {
    update({ busy: false, text: `Gagal mengirim: ${error.message}` });
  }
}

export const isBusy = () => state.busy;

export function mountProgress(container, onChange = () => {}) {
  const bar = document.createElement("progress");
  bar.max = 100;
  bar.style.width = "100%";
  const text = document.createElement("p");
  const retry = document.createElement("button");
  retry.className = "btn-primary";
  retry.textContent = "Coba lagi";
  retry.addEventListener("click", retryPolling);
  container.append(bar, text, retry);
  view = { bar, text, retry, onChange };
  render();
}
