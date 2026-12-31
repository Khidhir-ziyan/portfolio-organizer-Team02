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

let state = { jobId: null, percent: 0, text: "", busy: false };
let view = null; // elemen di layar yang sedang tampil

function render() {
  if (!view) return;
  view.bar.hidden = !state.jobId;
  view.bar.value = state.percent;
  view.text.textContent = state.text;
  view.onChange();
}

function update(changes) {
  state = { ...state, ...changes };
  render();
}

// Draft API memakai {total, done}, Issue #2 memakai angka 0-100. Keduanya diterima.
export function toPercent(progress) {
  if (typeof progress === "number") return Math.min(100, Math.max(0, Math.round(progress)));
  if (!progress?.total) return 0;
  return Math.round((progress.done / progress.total) * 100);
}

async function poll(jobId, errors = 0) {
  try {
    const job = await apiGet(`/media/jobs/${jobId}`);
    if (job.notImplemented) throw new Error("Endpoint status job belum tersedia");
    const percent = toPercent(job.progress);
    const count = job.progress?.total ? ` (${job.progress.done}/${job.progress.total} file)` : "";
    const finished = FINISHED.includes(job.status);
    update({ percent, busy: !finished, text: `${LABELS[job.status] || job.status}: ${percent}%${count}` });
    if (!finished) setTimeout(() => poll(jobId), POLL_MS);
  } catch (error) {
    if (errors < 3) {
      setTimeout(() => poll(jobId, errors + 1), POLL_MS);
    } else {
      update({ busy: false, text: `Status tidak bisa diambil: ${error.message}` });
    }
  }
}

export async function startImport(activityId, files) {
  if (state.busy) return;
  update({ jobId: null, percent: 0, busy: true, text: "Mengirim daftar file..." });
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
  container.append(bar, text);
  view = { bar, text, onChange };
  render();
}
