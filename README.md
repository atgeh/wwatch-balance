# wwatch-balance

A single-address balance watcher for Ethereum JSON-RPC endpoints. It polls `eth_getBalance`, prints the starting balance once, and then prints a line every time the value moves. No npm packages and no build step: Node 22 strips the types at runtime.

## Quick start

```sh
git clone https://github.com/atgeh/wwatch-balance
cd wwatch-balance
node --experimental-strip-types src/cli.ts 0xabc0000000000000000000000000000000000001 \
  --rpc http://localhost:8545 --interval 4000 --count 3
```

Sample output against a stub node that mines a transfer between polls:

```text
balance 1.5
+0.25 -> 1.75 (4001 ms)
-0.75 -> 1 (4002 ms)
```

## How it works

1. `parseArgs` turns the command line into a plain options object.
2. `getBalance` posts one `eth_getBalance` request per round with the `latest` block tag and converts the hex quantity to a `bigint`.
3. `diffSamples` compares the new sample with the previous one and returns `null` when the balance did not move.
4. `describeDelta` formats the change with a sign and the elapsed milliseconds between polls.

All three modules take the `fetch` implementation as an argument, which is what the tests use to avoid touching the network.

## Options

| Flag | Default | Meaning |
| --- | --- | --- |
| `--rpc <url>` | `http://localhost:8545` | JSON-RPC endpoint to poll |
| `--interval <ms>` | `5000` | Delay between polls |
| `--count <n>` | `0` | Stop after n polls; `0` runs until interrupted |
| `--decimals <n>` | `18` | Decimals used when formatting wei |

Exit codes: `0` when the requested number of polls completed, `2` for bad arguments or an RPC failure.

## Output format

Each line is one of:

- `balance <value>` for the first successful poll
- `<signed change> -> <value> (<elapsed> ms)` for every later poll that moved

Unchanged polls stay silent so the output can be piped into a log file.

## Project layout

```text
src/rpc.ts      json-rpc request, hex parsing, error type
src/watch.ts    sample types, wei formatting, delta calculation
src/cli.ts      argument parsing and the polling loop
tests/          node:test suites for all three modules
```

## Development and tests

```sh
node --experimental-strip-types --test tests/
```

The suite covers hex parsing, formatting, delta maths, argument defaults, and one stubbed `eth_getBalance` round trip.

## Limitations

Only `eth_getBalance` is implemented, so token balances and pending blocks are out of scope. Polling means you see changes after the fact; an endpoint that rate limits will surface as an `RpcError` with the HTTP status attached.

Released under the MIT license; see `LICENSE`.
