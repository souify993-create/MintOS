const FACTORY_ABI_EVENT = "TokenCreated";
const MAX_LOG_RANGE = 200;
const CONFIRMATIONS = 5;

function hexBigInt(value) { return BigInt(value || "0x0"); }
function word(data, index) { return BigInt("0x" + data.slice(2 + index * 64, 2 + (index + 1) * 64)); }
function topicAddress(topic) { return "0x" + topic.slice(-40).toLowerCase(); }
function bytesToString(hex) {
  const bytes = new Uint8Array((hex.length - 2) / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.slice(2 + i * 2, 4 + i * 2), 16);
  return new TextDecoder().decode(bytes);
}
function dynamicString(data, offsetWord) {
  const offset = Number(word(data, offsetWord)) * 2;
  const start = 2 + offset;
  const length = Number(BigInt("0x" + data.slice(start, start + 64)));
  return bytesToString("0x" + data.slice(start + 64, start + 64 + length * 2));
}
function uintWord(data, index) { return word(data, index).toString(); }
function rpc(env, method, params) {
  return fetch(env.BASE_SEPOLIA_RPC_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params })
  }).then(async r => {
    if (!r.ok) throw new Error("Base RPC HTTP " + r.status);
    const body = await r.json();
    if (body.error) throw new Error("Base RPC: " + body.error.message);
    return body.result;
  });
}
async function db(env, path, options = {}) {
  const response = await fetch(env.SUPABASE_URL + "/rest/v1/" + path, {
    ...options,
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      authorization: "Bearer " + env.SUPABASE_SERVICE_ROLE_KEY,
      "content-type": "application/json",
      prefer: options.prefer || "return=minimal",
      ...(options.headers || {})
    }
  });
  if (!response.ok) throw new Error("Supabase " + response.status + ": " + (await response.text()).slice(0, 500));
  if (response.status === 204) return null;
  return response.json();
}
async function blockTimestamp(env, blockNumber, cache) {
  if (!cache.has(blockNumber)) {
    cache.set(blockNumber, rpc(env, "eth_getBlockByNumber", ["0x" + blockNumber.toString(16), false])
      .then(block => Number(hexBigInt(block.timestamp))));
  }
  return cache.get(blockNumber);
}
async function indexOnce(env) {
  const factory = env.MINTOS_FACTORY_ADDRESS.toLowerCase();
  const cursorRows = await db(env, "chain_indexer_cursors?chain_key=eq.base&select=last_processed_height");
  const start = BigInt(env.MINTOS_INDEXER_START_BLOCK);
  let from = cursorRows.length ? BigInt(cursorRows[0].last_processed_height) + 1n : start;
  if (from < start) from = start;
  const head = hexBigInt(await rpc(env, "eth_blockNumber", []));
  const safeHead = head > BigInt(CONFIRMATIONS) ? head - BigInt(CONFIRMATIONS) : 0n;
  if (from > safeHead) return { status: "caught-up", from: from.toString(), safeHead: safeHead.toString() };
  const to = from + BigInt(MAX_LOG_RANGE - 1) > safeHead ? safeHead : from + BigInt(MAX_LOG_RANGE - 1);
  const fromHex = "0x" + from.toString(16), toHex = "0x" + to.toString(16);
  const timestampCache = new Map();

  const creationLogs = await rpc(env, "eth_getLogs", [{ address: factory, fromBlock: fromHex, toBlock: toHex }]);
  const created = [];
  const creationTxs = new Set();
  for (const log of creationLogs) {
    if (!log.topics || log.topics.length !== 4 || !log.transactionHash) continue;
    const token = topicAddress(log.topics[1]);
    const vault = topicAddress(log.topics[2]);
    const creator = topicAddress(log.topics[3]);
    const name = dynamicString(log.data, 0);
    const symbol = dynamicString(log.data, 1);
    const supply = uintWord(log.data, 2);
    const blockNumber = hexBigInt(log.blockNumber);
    creationTxs.add(log.transactionHash.toLowerCase());
    created.push({
      chain_key: "base", chain_id: 84532, token_address: token, vault_address: vault,
      creator_address: creator, name, symbol, decimals: 18, total_supply_raw: supply,
      status: "active", is_listed: true, creation_tx_hash: log.transactionHash,
      launch_block: Number(blockNumber), creation_log_index: Number(hexBigInt(log.logIndex)),
      created_at: new Date(await blockTimestamp(env, blockNumber, timestampCache) * 1000).toISOString()
    });
  }
  if (created.length) {
    await db(env, "tokens?on_conflict=chain_key,token_address", {
      method: "POST", body: JSON.stringify(created),
      prefer: "resolution=ignore-duplicates,return=minimal"
    });
  }

  const tokenRows = await db(env, "tokens?chain_key=eq.base&select=id,token_address,vault_address");
  const validTokens = tokenRows.filter(t => t.vault_address && /^0x[0-9a-f]{40}$/i.test(t.vault_address));
  let tradeCount = 0;
  for (let offset = 0; offset < validTokens.length; offset += 10) {
    const batch = validTokens.slice(offset, offset + 10);
    const logGroups = await Promise.all(batch.map(async t => ({
      token: t,
      logs: await rpc(env, "eth_getLogs", [{
        address: t.vault_address, fromBlock: fromHex, toBlock: toHex
      }])
    })));
    const trades = [];
    for (const group of logGroups) {
      for (const log of group.logs) {
        if (!log.transactionHash || creationTxs.has(log.transactionHash.toLowerCase())) continue;
        if (!log.topics || log.topics.length !== 2) continue;
        const dataBytes = (log.data.length - 2) / 2;
        const blockNumber = hexBigInt(log.blockNumber);
        const timestamp = await blockTimestamp(env, blockNumber, timestampCache);
        const base = {
          token_id: group.token.id, chain_key: "base", tx_hash: log.transactionHash,
          event_index: Number(hexBigInt(log.logIndex)), native_symbol: "ETH",
          block_number: Number(blockNumber), occurred_at: new Date(timestamp * 1000).toISOString()
        };
        if (dataBytes === 128) {
          trades.push({
            ...base, trader_address: topicAddress(log.topics[1]), side: "buy",
            amount_in_raw: uintWord(log.data, 0), fee_amount_raw: uintWord(log.data, 1),
            token_amount_raw: uintWord(log.data, 2), curve_eth_reserve_raw: uintWord(log.data, 3)
          });
        } else if (dataBytes === 160) {
          trades.push({
            ...base, trader_address: topicAddress(log.topics[1]), side: "sell",
            token_amount_raw: uintWord(log.data, 0), amount_in_raw: uintWord(log.data, 1),
            fee_amount_raw: uintWord(log.data, 2), curve_eth_reserve_raw: uintWord(log.data, 4)
          });
        }
      }
    }
    if (trades.length) {
      await db(env, "trades?on_conflict=chain_key,tx_hash,event_index", {
        method: "POST", body: JSON.stringify(trades),
        prefer: "resolution=ignore-duplicates,return=minimal"
      });
      tradeCount += trades.length;
    }
  }
  await db(env, "chain_indexer_cursors?on_conflict=chain_key", {
    method: "POST",
    body: JSON.stringify({ chain_key: "base", last_processed_height: to.toString(), updated_at: new Date().toISOString() }),
    prefer: "resolution=merge-duplicates,return=minimal"
  });
  return { status: "processed", from: from.toString(), through: to.toString(), indexedTokens: created.length, indexedTrades: tradeCount };
}
export default {
  async fetch() {
    return Response.json({ worker: "mintos-base-indexer", status: "ready", schedule: "every minute" });
  },
  async scheduled(controller, env, ctx) {
    ctx.waitUntil((async () => {
      const started = Date.now();
      try {
        if (!env.SUPABASE_SERVICE_ROLE_KEY) throw new Error("Missing SUPABASE_SERVICE_ROLE_KEY secret");
        const result = await indexOnce(env);
        console.log(JSON.stringify({ ...result, cron: controller.cron, durationMs: Date.now() - started }));
      } catch (error) {
        console.error(JSON.stringify({ status: "failed", message: String(error?.message || error), durationMs: Date.now() - started }));
        throw error;
      }
    })());
  }
};
