// Stop runaway decoding before it consumes the whole Whisper token budget.
// Require four exact cycles and at least 16 tokens to protect short repetitions.
export function looping(ids) {
  for (let period = 1; period <= 16; period++) {
    const length = Math.max(16, period * 4);
    if (ids.length < length) continue;
    let i = ids.length - 1;
    for (; i >= ids.length - length + period; i--)
      if (ids[i] !== ids[i - period]) break;
    if (i < ids.length - length + period) return true;
  }
  return false;
}

export function stopLoop(onRepeat, eos) {
  return (batch, logits) => {
    if (batch.length === 1 && looping(batch[0])) {
      logits.data.fill(-Infinity);
      logits.data[eos] = 0;
      onRepeat();
    }
    return logits;
  };
}
