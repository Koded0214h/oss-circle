import fs from 'node:fs';
import { monitorEventLoopDelay } from 'node:perf_hooks';

const loopDelay = monitorEventLoopDelay({ resolution: 20 });
loopDelay.enable();

export function openFileDescriptors(): number | undefined {
  for (const dir of ['/proc/self/fd', '/dev/fd']) {
    try {
      return fs.readdirSync(dir).length;
    } catch {
      /* not supported on this platform */
    }
  }
  return undefined;
}

export function threadCount(): number | undefined {
  try {
    const status = fs.readFileSync('/proc/self/status', 'utf8');
    const m = /^Threads:\s+(\d+)/m.exec(status);
    return m ? Number(m[1]) : undefined;
  } catch {
    return undefined; // only available on Linux
  }
}

/** Event-loop lag percentiles since the last call, in ms; resets the histogram. */
export function eventLoopLag(): { p50: number; p99: number; max: number } {
  const ms = (ns: number) => Math.round((ns / 1e6) * 10) / 10;
  const out = { p50: ms(loopDelay.percentile(50)), p99: ms(loopDelay.percentile(99)), max: ms(loopDelay.max) };
  loopDelay.reset();
  return out;
}

export function runtimeEvidence() {
  return {
    processUptimeSeconds: Math.round(process.uptime()),
    threadCount: threadCount(),
    openFileDescriptors: openFileDescriptors(),
  };
}
