"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowUpRight, ExternalLink, ShieldCheck } from "lucide-react";
import { isAddress } from "viem";
import { createSupabaseBrowserClient } from "@/lib/supabase";
import { WalletButton } from "@/components/wallet-button";
import { CurveTradePanel } from "@/components/curve-trade-panel";
import { TokenPriceChart } from "@/components/token-price-chart";
type Token={id:string;token_address:string;vault_address:string|null;creator_address:string;name:string;symbol:string;description:string|null;decimals:number;total_supply_raw:string;creation_tx_hash:string|null;created_at:string};
type Stats={price_native:string|null;market_cap_native:string|null;volume_24h_native:string;unique_traders_24h:number;trades_24h:number};
type Trade={tx_hash:string;trader_address:string;side:"buy"|"sell";amount_in_raw:string;token_amount_raw:string;occurred_at:string};
function short(v?:string|null){return v?v.slice(0,8)+"…"+v.slice(-6):"—";}
function amount(raw:string|null|undefined,decimals=18,digits=4){if(!raw)return"—";const n=Number(raw)/10**decimals;return Number.isFinite(n)?n.toLocaleString(undefined,{maximumFractionDigits:digits}):"—";}
function native(v:string|null|undefined){if(v==null)return"—";const n=Number(v);return Number.isFinite(n)?n.toLocaleString(undefined,{minimumFractionDigits:n>0&&n<0.000001?9:0,maximumFractionDigits:12})+" ETH":"—";}
export function TokenDetail({address}:{address:string}){
 const supabase=useMemo(()=>createSupabaseBrowserClient(),[]);
 const [token,setToken]=useState<Token|null>(null),[stats,setStats]=useState<Stats|null>(null),[trades,setTrades]=useState<Trade[]>([]);
 const [loading,setLoading]=useState(Boolean(supabase)),[error,setError]=useState<string|null>(null),[dataWarning,setDataWarning]=useState<string|null>(null),[retryCount,setRetryCount]=useState(0);
 useEffect(()=>{if(!supabase||!isAddress(address))return;let active=true;let tokenId:string|null=null;let channel:ReturnType<typeof supabase.channel>|null=null;
 const load=async()=>{
  const {data:t,error:e}=await supabase.from("tokens").select("id,token_address,vault_address,creator_address,name,symbol,description,decimals,total_supply_raw,creation_tx_hash,created_at").eq("chain_key","base").eq("token_address",address.toLowerCase()).eq("is_listed",true).in("status",["active","graduating","graduated"]).maybeSingle();
  if(!active)return;if(e){setError(e.message);setDataWarning("Token details could not be refreshed. Showing the last loaded information when available.");setLoading(false);return;}if(!t){setError(null);setDataWarning(null);setToken(null);setLoading(false);return;}tokenId=t.id;setError(null);setToken(t as Token);
  const [s,tr]=await Promise.all([supabase.from("token_stats").select("price_native,market_cap_native,volume_24h_native,unique_traders_24h,trades_24h").eq("token_id",t.id).maybeSingle(),supabase.from("trades").select("tx_hash,trader_address,side,amount_in_raw,token_amount_raw,occurred_at").eq("token_id",t.id).order("occurred_at",{ascending:false}).limit(500)]);
  if(!active)return;const warnings:string[]=[];if(s.error)warnings.push("Market statistics are temporarily unavailable.");else setStats(s.data as Stats|null);if(tr.error)warnings.push("Recent trades are temporarily unavailable.");else setTrades((tr.data??[]) as Trade[]);setDataWarning(warnings.length?warnings.join(" "):null);setLoading(false);
 };
 const initialLoad=load();
 void initialLoad.then(()=>{if(!active||!tokenId)return;channel=supabase.channel("mintos-token-"+tokenId)
  .on("postgres_changes",{event:"*",schema:"public",table:"token_stats",filter:"token_id=eq."+tokenId},()=>void load())
  .on("postgres_changes",{event:"INSERT",schema:"public",table:"trades",filter:"token_id=eq."+tokenId},()=>void load())
  .subscribe();});
 const timer=window.setInterval(()=>void load(),20000);
 return()=>{active=false;window.clearInterval(timer);if(channel)void supabase.removeChannel(channel);};
 },[supabase,address,retryCount]);
 return <main className="site-shell token-detail-shell">
  <header className="topbar"><Link className="brand" href="/"><span className="brand-mark"><span/></span><span>mint<span className="brand-os">os</span></span></Link><div className="token-detail-actions"><WalletButton/><Link className="token-back-link" href="/"><ArrowLeft size={15}/> Back to market</Link></div></header>
  {!isAddress(address)?<section className="token-state"><h1>Invalid token address</h1><p>The URL does not contain a valid EVM address.</p></section>:null}
  {isAddress(address)&&!supabase?<section className="token-state"><h1>Marketplace data unavailable</h1><p>MintOS is not connected to its Supabase data service. Try again later.</p></section>:null}
  {isAddress(address)&&supabase&&loading?<section className="token-state"><h1>Loading token…</h1><p>Fetching indexed Base Sepolia data.</p></section>:null}
  {isAddress(address)&&supabase&&!loading&&error&&!token?<section className="token-state"><h1>Could not load token data</h1><p>{error}</p><button className="primary-button" type="button" onClick={()=>{setError(null);setLoading(true);setRetryCount((count)=>count+1);}}>Try again</button></section>:null}
  {isAddress(address)&&supabase&&!loading&&!error&&!token?<section className="token-state"><h1>Token not found</h1><p>This token is not listed in the MintOS Base marketplace.</p><Link className="primary-button" href="/">Return to market</Link></section>:null}
  {token&&!loading?<><section className="token-detail-hero"><div className="token-detail-identity"><span className="token-detail-avatar">{token.symbol.slice(0,1)||"?"}</span><div><span className="eyebrow">BASE SEPOLIA TOKEN</span><h1>{token.name} <span>{"$"+token.symbol}</span></h1><p>{token.description||"A token launched through the MintOS fair-launch factory."}</p></div></div><span className="token-verified"><ShieldCheck size={14}/> Factory-indexed</span></section>
  <section className="token-stat-grid"><article><small>PRICE</small><strong>{native(stats?.price_native)}</strong><span>Latest indexed snapshot</span></article><article><small>MARKET CAP</small><strong>{native(stats?.market_cap_native)}</strong><span>Indexed snapshot only</span></article><article><small>24H VOLUME</small><strong>{native(stats?.volume_24h_native)}</strong><span>{stats?.trades_24h??0} indexed trades</span></article><article><small>24H TRADERS</small><strong>{stats?.unique_traders_24h??"—"}</strong><span>Unique wallet addresses</span></article></section>
  <TokenPriceChart trades={trades} decimals={token.decimals} symbol={token.symbol}/><CurveTradePanel vaultAddress={token.vault_address} tokenAddress={token.token_address} tokenSymbol={token.symbol} tokenDecimals={token.decimals}/><section className="token-detail-grid"><div className="token-detail-panel"><div className="token-panel-heading"><h2>Token information</h2><span>ON-CHAIN</span></div><dl>
   <div><dt>Token address</dt><dd><code>{short(token.token_address)}</code><a href={"https://sepolia.basescan.org/token/"+token.token_address} target="_blank" rel="noreferrer" aria-label="Open token on BaseScan"><ExternalLink size={14}/></a></dd></div>
   <div><dt>Creator</dt><dd><code>{short(token.creator_address)}</code><a href={"https://sepolia.basescan.org/address/"+token.creator_address} target="_blank" rel="noreferrer" aria-label="Open creator on BaseScan"><ExternalLink size={14}/></a></dd></div>
   <div><dt>Curve vault</dt><dd><code>{short(token.vault_address)}</code>{token.vault_address&&<a href={"https://sepolia.basescan.org/address/"+token.vault_address} target="_blank" rel="noreferrer" aria-label="Open vault on BaseScan"><ExternalLink size={14}/></a>}</dd></div>
   <div><dt>Total supply</dt><dd>{amount(token.total_supply_raw,token.decimals,0)} {token.symbol}</dd></div><div><dt>Created</dt><dd>{new Date(token.created_at).toLocaleString()}</dd></div>
   <div><dt>Creation transaction</dt><dd>{token.creation_tx_hash?<><code>{short(token.creation_tx_hash)}</code><a href={"https://sepolia.basescan.org/tx/"+token.creation_tx_hash} target="_blank" rel="noreferrer"><ExternalLink size={14}/></a></>:"Not indexed"}</dd></div>
  </dl></div><div className="token-detail-panel"><div className="token-panel-heading"><h2>Recent trades</h2><span>LAST 20</span></div>
  {trades.length?<div className="token-trades-list">{trades.slice(0,20).map(t=><div className="token-trade-row" key={t.tx_hash+t.occurred_at}><span className={t.side==="buy"?"trade-buy":"trade-sell"}>{t.side.toUpperCase()}</span><span>{amount(t.token_amount_raw,token.decimals)} {token.symbol}</span><code>{short(t.trader_address)}</code><a href={"https://sepolia.basescan.org/tx/"+t.tx_hash} target="_blank" rel="noreferrer"><ArrowUpRight size={13}/></a></div>)}</div>:<div className="token-no-trades"><strong>No indexed trades yet</strong><p>No trades have been indexed for this token yet.</p></div>}</div></section>
  {dataWarning&&<p className="token-data-warning" role="status">{dataWarning}</p>}<p className="token-detail-disclaimer">MintOS Base Sepolia testnet preview. Use test ETH only. Market metrics are indexed snapshots and may lag; trade quotes are read directly from the curve vault.</p></>:null}
 </main>;
}
