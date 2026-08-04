import { pathToFileURL } from "node:url";

import { getBalance, type FetchLike } from "./rpc.ts";
import { describeDelta, diffSamples, formatWei, type Sample } from "./watch.ts";

export type CliOptions = {
  address: string;
  rpc: string;
  intervalMs: number;
  count: number;
  decimals: number;
};

export const USAGE =
  "usage: wwatch <address> [--rpc <url>] [--interval <ms>] [--count <n>] [--decimals <n>]";

function need(argv: string[], index: number, flag: string): string {
  const value = argv[index];
  if (value === undefined) {
    throw new Error(`${flag} needs a value`);
  }
  return value;
}

function positiveInt(raw: string, flag: string): number {
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${flag} expects a positive integer, got ${raw}`);
  }
  return value;
}

function nonNegativeInt(raw: string, flag: string): number {
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`${flag} expects a non-negative integer, got ${raw}`);
  }
  return value;
}

export function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = {
    address: "",
    rpc: "http://localhost:8545",
    intervalMs: 5000,
    count: 0,
    decimals: 18,
  };
  const positional: string[] = [];
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    switch (token) {
      case "--rpc":
        options.rpc = need(argv, index + 1, token);
        index += 1;
        break;
      case "--interval":
        options.intervalMs = positiveInt(need(argv, index + 1, token), token);
        index += 1;
        break;
      case "--count":
        options.count = nonNegativeInt(need(argv, index + 1, token), token);
        index += 1;
        break;
      case "--decimals":
        options.decimals = positiveInt(need(argv, index + 1, token), token);
        index += 1;
        break;
      case "--help":
        throw new Error(USAGE);
      default:
        if (token.startsWith("-")) {
          throw new Error(`unknown flag: ${token}`);
        }
        positional.push(token);
    }
  }
  if (positional.length !== 1) {
    throw new Error(`expected exactly one address\n${USAGE}`);
  }
  options.address = positional[0];
  return options;
}

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export type Log = (line: string) => void;

export async function run(
  options: CliOptions,
  fetchImpl: FetchLike,
  log: Log = (line) => console.log(line),
  sleep: (ms: number) => Promise<void> = wait,
): Promise<number> {
  let previous: Sample | null = null;
  let rounds = 0;
  while (true) {
    const current: Sample = {
      at: Date.now(),
      wei: await getBalance(fetchImpl, options.rpc, options.address),
    };
    if (previous === null) {
      log(`balance ${formatWei(current.wei, options.decimals)}`);
    } else {
      const delta = diffSamples(previous, current);
      if (delta !== null) {
        log(describeDelta(delta, options.decimals));
      }
    }
    previous = current;
    rounds += 1;
    if (options.count !== 0 && rounds >= options.count) {
      return 0;
    }
    await sleep(options.intervalMs);
  }
}

export async function main(
  argv: string[],
  fetchImpl: FetchLike = globalThis.fetch as unknown as FetchLike,
): Promise<number> {
  let options: CliOptions;
  try {
    options = parseArgs(argv);
  } catch (error) {
    console.error((error as Error).message);
    return 2;
  }
  try {
    return await run(options, fetchImpl);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`watch failed: ${message}`);
    return 2;
  }
}

if (process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
