/* global process, console */
import { createClient } from "@supabase/supabase-js";
import { createPublicClient, http, parseAbiItem } from "viem";
import { baseSepolia } from "viem/chains";

const required = [
  "BASE_SEPOLIA_RPC_URL",
  "MINTOS_FACTORY_ADDRESS",
  "MINTOS_INDEXER_START_BLOCK",
  "SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
];
for (const key of required) {
  if (!process.env[key]) throw new Error(`Missing required environment variable: ${key}`);
}

const factoryAddress = process.env.MINTOS_FACTORY_ADDRESS.toLowerCase();
if (!/^0x[0-9a-f]{40}$/.test(factoryAddress)) {
  throw new Error("MINTOS_FACTORY_ADDRESS must be a valid EVM address.");
}

const startBlock = BigInt(process.env.MINTOS_INDEXER_START_BLOCK);
const confirmations = BigInt(process.env.MINTOS_INDEXER_CONFIRMATIONS ?? "5");
const chunkSize = BigInt(process.env.MINTOS_INDEXER_CHUNK_SIZE ?? "1000");
const maxBlocksPerRun = BigInt(process.env.MINTOS_INDEXER_MAX_BLOCKS_PER_RUN ?? "10000");
if (startBlock < 0n || confirmations < 0n || chunkSize < 1n || maxBlocksPerRun < 1n) {
  throw new Error("Indexer block settings must be non-negative and chunk limits must be positive.");
}

const tokenCreatedEvent = parseAbiItem(
  "event TokenCreated(address indexed token, address indexed curveVault, address indexed creator, string name, string symbol, uint256 totalSupply)"
);
const client = createPublicClient({
  chain: baseSepolia,
  transport: http(process.env.BASE_SEPOLIA_RPC_URL),
});
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY,
  { auth: { persistSession: false, autoRefreshToken: false } }
);

const { data: cursorRow, error: cursorError } = await supabase
  .from("chain_indexer_cursors")
  .select("last_processed_height")
  .eq("chain_key", "base")
  .maybeSingle();
if (cursorError) throw cursorError;

let nextBlock = cursorRow
  ? BigInt(cursorRow.last_processed_height) + 1n
  : startBlock;
if (nextBlock < startBlock) nextBlock = startBlock;

const head = await client.getBlockNumber();
const safeHead = head > confirmations ? head - confirmations : 0n;
const runEnd = nextBlock + maxBlocksPerRun - 1n < safeHead
  ? nextBlock + maxBlocksPerRun - 1n
  : safeHead;

if (nextBlock > runEnd) {
  console.log(JSON.stringify({ status: "caught-up", nextBlock: nextBlock.toString(), safeHead: safeHead.toString() }));
} else {
  let indexedEvents = 0;
  let processedThrough = nextBlock - 1n;
  const timestampCache = new Map();

  while (nextBlock <= runEnd) {
    const toBlock = nextBlock + chunkSize - 1n < runEnd
      ? nextBlock + chunkSize - 1n
      : runEnd;

    const logs = await client.getLogs({
      address: factoryAddress,
      event: tokenCreatedEvent,
      fromBlock: nextBlock,
      toBlock,
    });

    const rows = await Promise.all(logs.map(async (log) => {
      const blockNumber = log.blockNumber;
      if (blockNumber === null || !log.transactionHash || log.logIndex === undefined) {
        throw new Error("Factory event is missing block or transaction identity.");
      }
      const blockKey = blockNumber.toString();
      if (!timestampCache.has(blockKey)) {
        timestampCache.set(blockKey, client.getBlock({ blockNumber }).then((block) => Number(block.timestamp)));
      }
      const timestamp = await timestampCache.get(blockKey);
      const args = log.args;
      if (!args.token || !args.curveVault || !args.creator || !args.name || !args.symbol || args.totalSupply === undefined) {
        throw new Error("TokenCreated event is missing required arguments.");
      }

      return {
        chain_key: "base",
        chain_id: 84532,
        token_address: args.token.toLowerCase(),
        vault_address: args.curveVault.toLowerCase(),
        creator_address: args.creator.toLowerCase(),
        name: args.name,
        symbol: args.symbol,
        decimals: 18,
        total_supply_raw: args.totalSupply.toString(),
        status: "active",
        is_listed: true,
        creation_tx_hash: log.transactionHash,
        launch_block: Number(blockNumber),
        creation_log_index: log.logIndex,
        created_at: new Date(timestamp * 1000).toISOString(),
      };
    }));

    if (rows.length > 0) {
      const { error } = await supabase
        .from("tokens")
        .upsert(rows, {
          onConflict: "chain_key,token_address",
          ignoreDuplicates: true,
        });
      if (error) throw error;
      indexedEvents += rows.length;
    }

    const { error: cursorWriteError } = await supabase
      .from("chain_indexer_cursors")
      .upsert({
        chain_key: "base",
        last_processed_height: toBlock.toString(),
        updated_at: new Date().toISOString(),
      }, { onConflict: "chain_key" });
    if (cursorWriteError) throw cursorWriteError;

    processedThrough = toBlock;
    nextBlock = toBlock + 1n;
  }

  console.log(JSON.stringify({
    status: "processed",
    indexedEvents,
    processedThrough: processedThrough.toString(),
    safeHead: safeHead.toString(),
  }));
}
