export type FetchLike = (
  url: string,
  init: { method: string; headers: Record<string, string>; body: string; signal: AbortSignal },
) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

export type RpcErrorBody = { code: number; message: string };

export class RpcError extends Error {
  readonly code: number;
  readonly status: number;

  constructor(code: number, message: string, status = 0) {
    super(message);
    this.name = "RpcError";
    this.code = code;
    this.status = status;
  }
}

const HEX_QUANTITY = /^0x[0-9a-fA-F]+$/;

export function parseHexQuantity(value: string): bigint {
  if (!HEX_QUANTITY.test(value)) {
    throw new RpcError(-1, `invalid hex quantity: ${value}`);
  }
  return BigInt(value);
}

export async function callRpc(
  fetchImpl: FetchLike,
  url: string,
  method: string,
  params: unknown[],
  timeoutMs = 5000,
): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let payload: unknown;
  try {
    const response = await fetchImpl(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new RpcError(-2, `http ${response.status} from ${url}`, response.status);
    }
    payload = await response.json();
  } finally {
    clearTimeout(timer);
  }
  const body = payload as { result?: unknown; error?: RpcErrorBody };
  if (body.error !== undefined) {
    throw new RpcError(body.error.code, body.error.message);
  }
  if (typeof body.result !== "string") {
    throw new RpcError(-3, `missing result for ${method}`);
  }
  return body.result;
}

export async function getBalance(fetchImpl: FetchLike, url: string, address: string): Promise<bigint> {
  const hex = await callRpc(fetchImpl, url, "eth_getBalance", [address, "latest"]);
  return parseHexQuantity(hex);
}
