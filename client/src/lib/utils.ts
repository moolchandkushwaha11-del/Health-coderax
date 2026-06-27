import {
  nativeToScVal,
  scValToNative,
  xdr,
  Address,
  Contract,
  TransactionBuilder,
  BASE_FEE,
  rpc,
} from "@stellar/stellar-sdk";
import {
  isConnected,
  getAddress,
  signTransaction,
} from "@stellar/freighter-api";

// ─── Network Config ───────────────────────────────────────────────────────
export const RPC_URL = "https://soroban-testnet.stellar.org";
export const NETWORK_PASSPHRASE = "Test SDF Network ; September 2015";

// These will be set after deployment
export let CONTRACT_ADDRESS: string | null = null;
export function setContractAddress(addr: string) {
  CONTRACT_ADDRESS = addr;
}

// ─── ScVal Converters ─────────────────────────────────────────────────────
export function toScValString(v: string) {
  return nativeToScVal(v, { type: "string" });
}

export function toScValU32(v: number) {
  return nativeToScVal(v, { type: "u32" });
}

export function toScValI128(v: number | bigint) {
  return nativeToScVal(v, { type: "i128" });
}

export function toScValAddress(v: string) {
  return new Address(v).toScVal();
}

export function toScValBool(v: boolean) {
  return nativeToScVal(v);
}

export function toScValU64(v: number | bigint) {
  return nativeToScVal(v);
}

export function toScValI64(v: number | bigint) {
  return nativeToScVal(v);
}

// ─── Freighter Helpers ────────────────────────────────────────────────────
export async function connectWallet(): Promise<string | null> {
  try {
    const { isConnected: connected } = await isConnected();
    if (!connected) {
      const { address } = await getAddress();
      return address;
    }
    const { address } = await getAddress();
    return address;
  } catch {
    return null;
  }
}

export async function getPublicKey(): Promise<string | null> {
  try {
    const { address } = await getAddress();
    return address;
  } catch {
    return null;
  }
}

export async function signAndSendTransaction(
  txXdr: string,
  network: string = NETWORK_PASSPHRASE
): Promise<string | null> {
  try {
    const { signedTxXdr } = await signTransaction(txXdr, {
      networkPassphrase: network,
    });
    const server = new rpc.Server(RPC_URL);
    const tx = TransactionBuilder.fromXDR(signedTxXdr, network);
    const send = await server.sendTransaction(tx);
    if (send.status === "PENDING") {
      return send.hash;
    }
    return null;
  } catch (e) {
    console.error("Transaction failed:", e);
    return null;
  }
}

// ─── RPC Helpers ──────────────────────────────────────────────────────────
export async function readContract(
  method: string,
  args: xdr.ScVal[],
  source?: string
): Promise<any> {
  if (!CONTRACT_ADDRESS) throw new Error("Contract address not set");
  const server = new rpc.Server(RPC_URL);

  // Build a dummy transaction to simulate
  const sourceAccount = source
    ? await server.getAccount(source)
    : await server.getAccount(
        "GBZXJ7M2RQMGVCM5C6Z3K7Y6O4KQJ6M6Z6Z6Z6Z6Z6Z6Z6Z6Z6Z6Z6Z6"
      );

  const contract = new Contract(CONTRACT_ADDRESS);
  const tx = new TransactionBuilder(sourceAccount, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(contract.call(method, ...args))
    .setTimeout(30)
    .build();

  const sim = await server.simulateTransaction(tx);
  if ("error" in sim && sim.error) throw new Error(sim.error);
  if (!("result" in sim) || !sim.result) throw new Error("No result from simulation");

  return scValToNative(sim.result.retval);
}

export async function callContract(
  method: string,
  args: xdr.ScVal[],
  source: string,
  _submit: boolean = true
): Promise<string | null> {
  if (!CONTRACT_ADDRESS) throw new Error("Contract address not set");
  const server = new rpc.Server(RPC_URL);
  const account = await server.getAccount(source);
  const contract = new Contract(CONTRACT_ADDRESS);

  const tx = new TransactionBuilder(account, {
    fee: BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(contract.call(method, ...args))
    .setTimeout(30)
    .build();

  const sim = await server.simulateTransaction(tx);
  if ("error" in sim && sim.error) throw new Error(`Simulation error: ${sim.error}`);
  if (!("result" in sim) || !sim.result) throw new Error("Simulation produced no result");

  // Assemble the transaction with simulation result
  const assembled = rpc.assembleTransaction(tx, sim);
  const xdrToSign = assembled.build().toEnvelope().toXDR("base64");

  const txHash = await signAndSendTransaction(xdrToSign);
  if (!txHash) throw new Error("Transaction failed to submit");

  // Wait for completion
  for (let i = 0; i < 30; i++) {
    const result = await server.getTransaction(txHash);
    if (result.status === "SUCCESS") return txHash;
    if (result.status === "FAILED") throw new Error("Transaction failed on chain");
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error("Transaction timeout");
}
