// Each recorder is stopped and replaced so every submitted file has a header.
// Bound both session length and backlog when the provider is slow.
export async function captureSegments(
  signal: AbortSignal,
  handle: (blob: Blob, index: number) => Promise<void>,
  notify: (message: string) => void,
  finish: () => void,
) {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)
    throw Error(
      "Microphone capture is unavailable. Upload audio or type a message.",
    );
  const media = await navigator.mediaDevices.getUserMedia({
    audio: { noiseSuppression: true, echoCancellation: true },
  });
  let context: AudioContext | undefined,
    rec: MediaRecorder | undefined,
    clock: ReturnType<typeof setInterval> | undefined;
  let index = 0,
    queued = 0,
    draining = false,
    stopped = false;
  const started = performance.now();
  function release() {
    if (stopped) return;
    stopped = true;
    clearInterval(clock);
    if (rec?.state === "recording") rec.stop();
    media.getTracks().forEach((t) => t.stop());
    void context?.close();
  }
  if (signal.aborted) {
    release();
    return;
  }
  signal.addEventListener("abort", release, { once: true });
  try {
    context = new AudioContext();
    await context.resume();
    if (signal.aborted) return;
    const node = context.createAnalyser();
    node.fftSize = 2048;
    context.createMediaStreamSource(media).connect(node);
    const samples = new Float32Array(node.fftSize);
    let start = 0,
      first = 0,
      last = 0;
    function record() {
      start = performance.now();
      first = last = 0;
      const recorder = (rec = new MediaRecorder(media, {
        audioBitsPerSecond: 48000,
      }));
      let parts: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size) parts.push(e.data);
      };
      recorder.onerror = () => {
        if (!stopped) {
          finish();
          notify("Recording failed. Retry or upload audio.");
        }
      };
      recorder.onstop = () => {
        if (stopped || signal.aborted) return;
        if (first && parts.length) {
          const blob = new Blob(parts, { type: recorder.mimeType });
          queued++;
          handle(blob, index++)
            .catch((e) => {
              if (!signal.aborted) {
                finish();
                notify(e.message);
              }
            })
            .finally(() => queued--);
        }
        if (draining || queued >= 3 || performance.now() - started >= 300000) {
          clearInterval(clock);
          media.getTracks().forEach((t) => t.stop());
          notify("Capture paused. Finishing pending captions…");
          clock = setInterval(() => {
            if (!queued) {
              finish();
              notify("Session ended. Export your captions before restarting.");
            }
          }, 200);
          return;
        }
        try {
          record();
        } catch {
          finish();
          notify("Cannot continue recording. Check your microphone.");
        }
      };
      recorder.start();
    }
    record();
    clock = setInterval(() => {
      if (rec?.state !== "recording") return;
      node.getFloatTimeDomainData(samples);
      const rms = Math.sqrt(
        samples.reduce((s, x) => s + x * x, 0) / samples.length,
      );
      const now = performance.now();
      if (rms > 0.014) {
        first ||= now;
        last = now;
      }
      if ((first && now - last >= 650) || now - start >= 8000) rec.stop();
    }, 80);
    notify(
      "Listening · pause between phrases. Finish saves the last phrase. Stop cancels pending audio.",
    );
    return () => {
      if (stopped || draining) return;
      draining = true;
      if (rec?.state === "recording") rec.stop();
    };
  } catch (e) {
    release();
    throw e;
  }
}
