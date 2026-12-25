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
const boughtEvent = parseAbiItem(
  "event Bought(address indexed buyer, uint256 grossEthIn, uint256 fee, uint256 tokensOut, uint256 realEthReserve)"
);
const soldEvent = parseAbiItem(
  "event Sold(address indexed seller, uint256 tokensIn, uint256 grossEthOut, uint256 fee, uint256 netEthOut, uint256 realEthReserve)"
);

async function mapInBatches(items, batchSize, mapper) {
  const results = [];
  for (let offset = 0; offset < items.length; offset += batchSize) {
    const batch = items.slice(offset, offset + batchSize);
    results.push(...await Promise.all(batch.map(mapper)));
  }
  return results;
}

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
  let indexedTokens = 0;
  let indexedTrades = 0;
  let processedThrough = nextBlock - 1n;
  const timestampCache = new Map();

  async function blockTimestamp(blockNumber) {
    const key = blockNumber.toString();
    if (!timestampCache.has(key)) {
      timestampCache.set(key, client.getBlock({ blockNumber }).then((block) => Number(block.timestamp)));
    }
    return timestampCache.get(key);
  }

  while (nextBlock <= runEnd) {
    const toBlock = nextBlock + chunkSize - 1n < runEnd
      ? nextBlock + chunkSize - 1n
      : runEnd;

    const creationLogs = await client.getLogs({
      address: factoryAddress,
      event: tokenCreatedEvent,
      fromBlock: nextBlock,
      toBlock,
    });

    const tokenRows = await Promise.all(creationLogs.map(async (log) => {
      const blockNumber = log.blockNumber;
      if (blockNumber === null || !log.transactionHash || log.logIndex === undefined) {
        throw new Error("Factory event is missing block or transaction identity.");
      }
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
        created_at: new Date(await blockTimestamp(blockNumber) * 1000).toISOString(),
      };
    }));

    if (tokenRows.length > 0) {
      const { error } = await supabase.from("tokens").upsert(tokenRows, {
        onConflict: "chain_key,token_address",
        ignoreDuplicates: true,
      });
      if (error) throw error;
      indexedTokens += tokenRows.length;
    }

    // Load the known vault set after token creation events are saved, so trades in
    // the same block range are also discoverable. This is intentionally Base-only.
    const { data: tokenRecords, error: tokenReadError } = await supabase
      .from("tokens")
      .select("id,token_address,vault_address")
      .eq("chain_key", "base")
      .not("vault_address", "is", null);
    if (tokenReadError) throw tokenReadError;

    const vaultRecords = (tokenRecords ?? []).filter((row) =>
      typeof row.vault_address === "string" && /^0x[0-9a-fA-F]{40}$/.test(row.vault_address)
    );
    const tokenByVault = new Map(vaultRecords.map((row) => [row.vault_address.toLowerCase(), row]));
    const tradeLogs = (await mapInBatches(vaultRecords, 10, async (record) => {
      const address = record.vault_address.toLowerCase();
      const [buys, sells] = await Promise.all([
        client.getLogs({ address, event: boughtEvent, fromBlock: nextBlock, toBlock }),
        client.getLogs({ address, event: soldEvent, fromBlock: nextBlock, toBlock }),
      ]);
      return [...buys, ...sells];
    })).flat().sort((a, b) => {
      const blockOrder = Number(a.blockNumber ?? 0n) - Number(b.blockNumber ?? 0n);
      return blockOrder || Number(a.logIndex ?? 0) - Number(b.logIndex ?? 0);
    });

    const tradeRows = await Promise.all(tradeLogs.map(async (log) => {
      const blockNumber = log.blockNumber;
      if (blockNumber === null || !log.transactionHash || log.logIndex === undefined || !log.address) {
        throw new Error("Trade event is missing its block, transaction, log index, or vault.");
      }
      const tokenRecord = tokenByVault.get(log.address.toLowerCase());
      if (!tokenRecord) throw new Error("Trade event came from an unindexed curve vault.");
      const timestamp = await blockTimestamp(blockNumber);
      const args = log.args;

      if (log.eventName === "Bought") {
        if (!args.buyer || args.grossEthIn === undefined || args.fee === undefined ||
            args.tokensOut === undefined || args.realEthReserve === undefined) {
          throw new Error("Bought event is missing required arguments.");
        }
        return {
          token_id: tokenRecord.id,
          chain_key: "base",
          tx_hash: log.transactionHash,
          event_index: log.logIndex,
          trader_address: args.buyer.toLowerCase(),
          side: "buy",
          amount_in_raw: args.grossEthIn.toString(),
          token_amount_raw: args.tokensOut.toString(),
          fee_amount_raw: args.fee.toString(),
          curve_eth_reserve_raw: args.realEthReserve.toString(),
          native_symbol: "ETH",
          block_number: Number(blockNumber),
          occurred_at: new Date(timestamp * 1000).toISOString(),
        };
      }

      if (!args.seller || args.tokensIn === undefined || args.grossEthOut === undefined ||
          args.fee === undefined || args.realEthReserve === undefined) {
        throw new Error("Sold event is missing required arguments.");
      }
      return {
        token_id: tokenRecord.id,
        chain_key: "base",
        tx_hash: log.transactionHash,
        event_index: log.logIndex,
        trader_address: args.seller.toLowerCase(),
        side: "sell",
        amount_in_raw: args.grossEthOut.toString(),
        token_amount_raw: args.tokensIn.toString(),
        fee_amount_raw: args.fee.toString(),
        curve_eth_reserve_raw: args.realEthReserve.toString(),
        native_symbol: "ETH",
        block_number: Number(blockNumber),
        occurred_at: new Date(timestamp * 1000).toISOString(),
      };
    }));

    if (tradeRows.length > 0) {
      const { error } = await supabase.from("trades").upsert(tradeRows, {
        onConflict: "chain_key,tx_hash,event_index",
        ignoreDuplicates: true,
      });
      if (error) throw error;
      indexedTrades += tradeRows.length;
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
    indexedTokens,
    indexedTrades,
    processedThrough: processedThrough.toString(),
    safeHead: safeHead.toString(),
  }));
}
