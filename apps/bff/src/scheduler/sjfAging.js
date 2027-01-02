
/**
 * OS-2: Shortest Job First (SJF) + Aging Scheduler
 */

const AGING_INTERVAL_MS = 5000;

class SJFAgingScheduler {
  constructor() {
    this.queue = [];
    this.running = false;
  }

  // Memperkirakan ukuran pekerjaan berdasarkan ukuran file.
  estimateWork(files) {
    return files.reduce((total, file) => {
      if (Number.isFinite(file?.size) && file.size >= 0) {
        return total + file.size / (1024 * 1024);
      }

      return total + 1;
    }, 0);
  }

  // Menambahkan pekerjaan ke antrean.
  addJob(task, files) {
    return new Promise((resolve, reject) => {
      this.queue.push({
        task,
        resolve,
        reject,
        createdAt: Date.now(),
        estimatedWork: this.estimateWork(files),
      });

      this.processNext();
    });
  }

  // Menghitung prioritas berdasarkan SJF dan Aging.
  getPriority(job) {
    const waitingTime = Date.now() - job.createdAt;
    const aging = waitingTime / AGING_INTERVAL_MS;

    return Math.max(0, job.estimatedWork - aging);
  }

  // Menjalankan pekerjaan dengan prioritas tertinggi.
  processNext() {
    if (this.running || this.queue.length === 0) {
      return;
    }

    this.running = true;

    setTimeout(async () => {
      this.queue.sort((a, b) => {
        return (
          this.getPriority(a) - this.getPriority(b) ||
          a.createdAt - b.createdAt
        );
      });

      const job = this.queue.shift();

      try {
        const result = await job.task();
        job.resolve(result);
      } catch (error) {
        job.reject(error);
      } finally {
        this.running = false;
        this.processNext();
      }
    }, 50);
  }
}

const scheduler = new SJFAgingScheduler();

module.exports = {
  SJFAgingScheduler,
  scheduler,
};
