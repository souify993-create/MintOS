import {useEffect,useState} from "react";
import {supabase} from "./supabase";
import {ArrowUpRight,Search} from "lucide-react";
export type Token={id:string;mint_address:string;name:string;symbol:string;logo_url:string|null;created_at:string;market_cap_sol?:number;volume_24h?:number;raydium_pool_address?:string|null;is_live?:boolean;priceUsd?:string;priceChange24h?:number;liquidityUsd?:number;marketCapUsd?:number};
export default function TokenList({onTrade}:{onTrade:(mint:string)=>void}){
 const [rows,setRows]=useState<Token[]>([]);const [query,setQuery]=useState("");
 useEffect(()=>{
  if(!supabase)return;
  let active=true;
  const load=async()=>{
   const {data}=await supabase!.from("tokens").select("*").order("created_at",{ascending:false}).limit(25);
   const tokens=(data||[]) as Token[];if(!active)return;setRows(tokens);
   if(!tokens.length)return;
   try{
    const addresses=tokens.map(t=>t.mint_address).join(",");
    const response=await fetch(`https://api.dexscreener.com/latest/dex/tokens/${addresses}`);
    if(!response.ok)return;
    const result=await response.json();
    const pairs=(result.pairs||[]).filter((p:any)=>p.chainId==="solana");
    const best=new Map<string,any>();
    for(const pair of pairs){const key=String(pair.baseToken?.address||"");const previous=best.get(key);if(!previous||Number(pair.liquidity?.usd||0)>Number(previous.liquidity?.usd||0))best.set(key,pair);}
    if(active)setRows(tokens.map(t=>{const p=best.get(t.mint_address);return p?{...t,priceUsd:p.priceUsd,priceChange24h:Number(p.priceChange?.h24||0),liquidityUsd:Number(p.liquidity?.usd||0),marketCapUsd:Number(p.marketCap||p.fdv||0),volume_24h:Number(p.volume?.h24||0),raydium_pool_address:p.dexId==="raydium"?(p.pairAddress||null):t.raydium_pool_address}:t;}));
   }catch{/* Market data is optional; token launches remain visible if the provider is unavailable. */}
  };
  load();
  const channel=supabase.channel("tokens-live").on("postgres_changes",{event:"*",schema:"public",table:"tokens"},load).subscribe();
  return()=>{active=false;supabase!.removeChannel(channel)};
 },[]);
 const filtered=rows.filter(t=>(t.name+" "+t.symbol+" "+t.mint_address).toLowerCase().includes(query.toLowerCase()));
 return <section className="panel" id="launches"><div className="section-title">✦ LIVE TOKEN LAUNCHES <span className="muted">Fresh on Solana</span></div><div className="search"><Search size={16}/><input placeholder="Search tokens" value={query} onChange={e=>setQuery(e.target.value)}/></div><div className="token-list">{filtered.map(t=><article className="token-row" key={t.id}><div className="coin">{t.logo_url?<img src={t.logo_url} alt=""/>:t.symbol.slice(0,1)}</div><div className="token-info"><b>{t.name} <small>{t.symbol}</small></b><small>{t.priceUsd?"$"+Number(t.priceUsd).toPrecision(5)+" · ":""}{t.priceChange24h!==undefined?"24h "+(t.priceChange24h>=0?"+":"")+t.priceChange24h.toFixed(1)+"% · ":""}{t.marketCapUsd?"MC $"+Math.round(t.marketCapUsd).toLocaleString()+" · ":""}{t.liquidityUsd?"Liquidity $"+Math.round(t.liquidityUsd).toLocaleString()+" · ":""}{t.raydium_pool_address?"Raydium Pool Live":"Bonding"}</small><small className="mint-address">{t.mint_address.slice(0,5)}…{t.mint_address.slice(-4)}</small></div><button className="mini-btn" onClick={()=>onTrade(t.mint_address)}>Trade <ArrowUpRight size={13}/></button></article>)}{!filtered.length&&<p className="muted tiny">No launches yet. Create the first token.</p>}</div></section>
}