import type { Abi } from "viem";

export const MINTOS_FACTORY_ABI = [
  {
    type: "function",
    name: "createToken",
    stateMutability: "nonpayable",
    inputs: [
      { name: "name_", type: "string" },
      { name: "symbol_", type: "string" }
    ],
    outputs: [
      { name: "tokenAddress", type: "address" },
      { name: "vaultAddress", type: "address" }
    ]
  },
  {
    type: "event",
    name: "TokenCreated",
    anonymous: false,
    inputs: [
      { indexed: true, name: "token", type: "address" },
      { indexed: true, name: "curveVault", type: "address" },
      { indexed: true, name: "creator", type: "address" },
      { indexed: false, name: "name", type: "string" },
      { indexed: false, name: "symbol", type: "string" },
      { indexed: false, name: "totalSupply", type: "uint256" }
    ]
  }
] as const satisfies Abi;

export const MINTOS_FACTORY_CHAIN_ID = 84532;
