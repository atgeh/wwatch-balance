export type Sample = { at: number; wei: bigint };

export type Delta = {
  previous: bigint;
  current: bigint;
  change: bigint;
  elapsedMs: number;
};

export function formatWei(wei: bigint, decimals = 18): string {
  if (decimals <= 0) {
    return wei.toString();
  }
  const base = 10n ** BigInt(decimals);
  const whole = wei / base;
  const fraction = (wei % base).toString().padStart(decimals, "0").replace(/0+$/, "");
  return fraction.length > 0 ? `${whole}.${fraction}` : whole.toString();
}

export function formatSigned(change: bigint, decimals = 18): string {
  const sign = change > 0n ? "+" : change < 0n ? "-" : "";
  const absolute = change < 0n ? -change : change;
  return `${sign}${formatWei(absolute, decimals)}`;
}

export function diffSamples(previous: Sample, next: Sample): Delta | null {
  if (previous.wei === next.wei) {
    return null;
  }
  return {
    previous: previous.wei,
    current: next.wei,
    change: next.wei - previous.wei,
    elapsedMs: next.at - previous.at,
  };
}

export function describeDelta(delta: Delta, decimals = 18): string {
  return `${formatSigned(delta.change, decimals)} -> ${formatWei(delta.current, decimals)} (${delta.elapsedMs} ms)`;
}
