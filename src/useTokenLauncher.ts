import { useState } from "react";
import { Buffer } from "buffer";
import { useConnection,useWallet } from "@solana/wallet-adapter-react";
import { Keypair, PublicKey, SystemProgram, Transaction, TransactionInstruction, SYSVAR_RENT_PUBKEY } from "@solana/web3.js";
import { TOKEN_PROGRAM_ID, MINT_SIZE, getMinimumBalanceForRentExemptMint, createInitializeMintInstruction, getAssociatedTokenAddress, createAssociatedTokenAccountInstruction, createMintToInstruction, createSetAuthorityInstruction, AuthorityType } from "@solana/spl-token";
import { supabase } from "./supabase";
const METADATA_PROGRAM_ID=new PublicKey("metaqbxxUerdq28cj1RbAWkYQm3ybzjb6a8bt518x1s");
const encoder=new TextEncoder();
function u32(n:number){return [n&255,(n>>>8)&255,(n>>>16)&255,(n>>>24)&255]}
function borshString(s:string){const b=encoder.encode(s);return [...u32(b.length),...b]}
function metadataInstruction(mint:PublicKey,authority:PublicKey,payer:PublicKey,updateAuthority:PublicKey,name:string,symbol:string,uri:string){
 const [metadata]=PublicKey.findProgramAddressSync([encoder.encode("metadata"),METADATA_PROGRAM_ID.toBuffer(),mint.toBuffer()],METADATA_PROGRAM_ID);
 const data=new Uint8Array([33,...borshString(name),...borshString(symbol),...borshString(uri),0,0,0,0,0,0,0]);
 return new TransactionInstruction({programId:METADATA_PROGRAM_ID,keys:[{pubkey:metadata,isSigner:false,isWritable:true},{pubkey:mint,isSigner:false,isWritable:false},{pubkey:authority,isSigner:true,isWritable:false},{pubkey:payer,isSigner:true,isWritable:true},{pubkey:updateAuthority,isSigner:false,isWritable:false},{pubkey:SystemProgram.programId,isSigner:false,isWritable:false},{pubkey:SYSVAR_RENT_PUBKEY,isSigner:false,isWritable:false}],data:Buffer.from(data)});
}
export function useTokenLauncher(){
 const {connection}=useConnection();const wallet=useWallet();const [busy,setBusy]=useState(false);const [status,setStatus]=useState("");
 async function launch(input:{name:string;symbol:string;description:string;supply:string;image:File}){
  if(!wallet.publicKey||!wallet.sendTransaction)throw new Error("Connect a Solana wallet first.");
  if(!supabase)throw new Error("Supabase environment is not configured.");
  setBusy(true);setStatus("Uploading token image…");
  try{
   const mint=Keypair.generate();const fileExt=input.image.name.split(".").pop()||"png";const filePath=`${mint.publicKey.toBase58()}.${fileExt}`;
   const imageUpload=await supabase.storage.from("token-images").upload(filePath,input.image,{upsert:true,contentType:input.image.type});if(imageUpload.error)throw imageUpload.error;
   const imageUrl=supabase.storage.from("token-images").getPublicUrl(filePath).data.publicUrl;
   const metadata={name:input.name,symbol:input.symbol,description:input.description,image:imageUrl,properties:{files:[{uri:imageUrl,type:input.image.type}],category:"image"}};
   const metaPath=`${mint.publicKey.toBase58()}.json`;const metaUpload=await supabase.storage.from("token-images").upload(metaPath,new Blob([JSON.stringify(metadata)],{type:"application/json"}),{upsert:true,contentType:"application/json"});if(metaUpload.error)throw metaUpload.error;
   const metadataUri=supabase.storage.from("token-images").getPublicUrl(metaPath).data.publicUrl;
   const decimals=9;const amount=BigInt(input.supply)*10n**BigInt(decimals);if(amount<=0n)throw new Error("Supply must be greater than zero.");
   const lamports=await getMinimumBalanceForRentExemptMint(connection);const ata=await getAssociatedTokenAddress(mint.publicKey,wallet.publicKey);
   const tx=new Transaction().add(
    SystemProgram.createAccount({fromPubkey:wallet.publicKey,newAccountPubkey:mint.publicKey,space:MINT_SIZE,lamports,programId:TOKEN_PROGRAM_ID}),
    createInitializeMintInstruction(mint.publicKey,decimals,wallet.publicKey,null,TOKEN_PROGRAM_ID),
    createAssociatedTokenAccountInstruction(wallet.publicKey,ata,wallet.publicKey,mint.publicKey),
    createMintToInstruction(mint.publicKey,ata,wallet.publicKey,amount),
    metadataInstruction(mint.publicKey,wallet.publicKey,wallet.publicKey,wallet.publicKey,input.name.slice(0,32),input.symbol.slice(0,10),metadataUri),
    createSetAuthorityInstruction(mint.publicKey,wallet.publicKey,AuthorityType.MintTokens,null)
   );
   tx.feePayer=wallet.publicKey;tx.recentBlockhash=(await connection.getLatestBlockhash()).blockhash;tx.partialSign(mint);
   setStatus("Approve token creation in your wallet…");const signature=await wallet.sendTransaction(tx,connection);
   setStatus("Confirming on Solana…");await connection.confirmTransaction(signature,"confirmed");
   if(!wallet.signMessage)throw new Error("This wallet does not support message signing required to verify the launch.");
   const mintAddress=mint.publicKey.toBase58();const creatorAddress=wallet.publicKey.toBase58();
   const message=`MintOS token registration\nmint:${mintAddress}\ncreator:${creatorAddress}\ntx:${signature}`;
   setStatus("Verify launch ownership in your wallet…");
   const signed=await wallet.signMessage(new TextEncoder().encode(message));
   const walletSignature=btoa(Array.from(signed).map(v=>String.fromCharCode(v)).join(""));
   const {data,error}=await supabase.functions.invoke("register-token",{body:{mint_address:mintAddress,name:input.name,symbol:input.symbol,description:input.description,logo_url:imageUrl,total_supply:input.supply,creator_address:creatorAddress,metadata_uri:metadataUri,creation_signature:signature,message,wallet_signature:walletSignature}});
   if(error)throw error;if(data?.error)throw new Error(data.error);
   setStatus("Token created and verified successfully.");return{signature,mint:mintAddress};
  }finally{setBusy(false);}
 }
 return{launch,busy,status};
}