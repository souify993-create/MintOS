"use client";

import { useState, type CSSProperties } from "react";
import {
  concat,
  encodeAbiParameters,
  formatEther,
  parseEther,
  type Abi,
  type Hex,
  type Address
} from "viem";
import { baseSepolia } from "wagmi/chains";
import {
  useAccount,
  useConnect,
  usePublicClient,
  useSwitchChain,
  useWalletClient
} from "wagmi";
import { WalletButton } from "@/components/wallet-button";
import factoryArtifact from "@/lib/generated/mintos-factory.json";

const APPROVED_DEPLOYER = "0x81eA09FFCD83a867a78A0a3F260A7B1A5962A6B0" as const;
const VIRTUAL_ETH_RESERVE = parseEther("5");
const EXPECTED_GRADUATION_TARGET = parseEther("10");
const EXPECTED_FEE_BPS = 100;
const FACTORY_ABI = factoryArtifact.abi as Abi;
const FACTORY_BYTECODE = factoryArtifact.bytecode as Hex;

type DeploymentResult = {
  hash: Hex;
  address: `0x${string}`;
  gasCost: string;
};

export function TestnetFactoryDeployer() {
  const { address, chainId, isConnected } = useAccount();
  const { data: walletClient } = useWalletClient();
  const publicClient = usePublicClient({ chainId: baseSepolia.id });
  const { switchChain, isPending: isSwitching } = useSwitchChain();
  const { connectors, connect, isPending: isConnecting } = useConnect();
  const [estimate, setEstimate] = useState<string | null>(null);
  const [deployment, setDeployment] = useState<DeploymentResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stage, setStage] = useState("Ready for preflight checks.");

  const correctWallet = Boolean(address && address.toLowerCase() === APPROVED_DEPLOYER.toLowerCase());
  const correctChain = chainId === baseSepolia.id;

  async function deployFactory() {
    setError(null);
    setDeployment(null);
    setEstimate(null);

    if (!isConnected || !address || !walletClient || !publicClient) {
      setError("Connect the approved MetaMask wallet first.");
      return;
    }
    if (!correctWallet) {
      setError("Connected wallet does not match the approved Base Sepolia deployer and fee recipient.");
      return;
    }
    if (!correctChain || walletClient.chain?.id !== baseSepolia.id) {
      setError("Switch MetaMask to Base Sepolia before continuing.");
      return;
    }

    setBusy(true);
    try {
      setStage("Checking the exact factory deployment transaction…");
      const constructorData = encodeAbiParameters(
        [{ type: "uint256" }, { type: "address" }],
        [VIRTUAL_ETH_RESERVE, APPROVED_DEPLOYER]
      );
      const deploymentData = concat([FACTORY_BYTECODE, constructorData]);
      const [gas, gasPrice, balance] = await Promise.all([
        publicClient.estimateGas({ account: address, data: deploymentData }),
        publicClient.getGasPrice(),
        publicClient.getBalance({ address })
      ]);
      const estimatedCost = gas * gasPrice;
      const withSafetyMargin = estimatedCost + estimatedCost / 5n;
      setEstimate(`${formatEther(estimatedCost)} ETH (plus 20% safety margin)`);

      if (balance < withSafetyMargin) {
        throw new Error(
          `Insufficient Base Sepolia ETH. Estimated deployment cost with safety margin: ${formatEther(withSafetyMargin)} ETH. Wallet balance: ${formatEther(balance)} ETH. No transaction was sent.`
        );
      }

      setStage("Preflight passed. MetaMask will now ask you to review and sign the Base Sepolia deployment.");
      const hash = await walletClient.deployContract({
        account: address,
        chain: baseSepolia,
        abi: FACTORY_ABI,
        bytecode: FACTORY_BYTECODE,
        args: [VIRTUAL_ETH_RESERVE, APPROVED_DEPLOYER]
      });

      setStage("Transaction sent. Waiting for Base Sepolia confirmation…");
      const receipt = await publicClient.waitForTransactionReceipt({ hash });
      if (receipt.status !== "success" || !receipt.contractAddress) {
        throw new Error("The deployment transaction did not succeed. Check the transaction on BaseScan Sepolia.");
      }

      setStage("Verifying the deployed factory configuration on-chain…");
      const [reserveRaw, feeRecipientRaw, feeBpsRaw, graduationTargetRaw, code] = await Promise.all([
        publicClient.readContract({ address: receipt.contractAddress, abi: FACTORY_ABI, functionName: "virtualEthReserve" }),
        publicClient.readContract({ address: receipt.contractAddress, abi: FACTORY_ABI, functionName: "feeRecipient" }),
        publicClient.readContract({ address: receipt.contractAddress, abi: FACTORY_ABI, functionName: "FEE_BPS" }),
        publicClient.readContract({ address: receipt.contractAddress, abi: FACTORY_ABI, functionName: "GRADUATION_TARGET" }),
        publicClient.getBytecode({ address: receipt.contractAddress })
      ]);

      const reserve = reserveRaw as bigint;
      const feeRecipient = feeRecipientRaw as Address;
      const feeBps = feeBpsRaw as bigint;
      const graduationTarget = graduationTargetRaw as bigint;
      if (
        reserve !== VIRTUAL_ETH_RESERVE ||
        feeRecipient.toLowerCase() !== APPROVED_DEPLOYER.toLowerCase() ||
        feeBps !== BigInt(EXPECTED_FEE_BPS) ||
        graduationTarget !== EXPECTED_GRADUATION_TARGET ||
        !code
      ) {
        throw new Error("Factory deployed, but one or more on-chain configuration checks did not match. Do not configure the app yet.");
      }

      setDeployment({
        hash,
        address: receipt.contractAddress,
        gasCost: formatEther(receipt.gasUsed * receipt.effectiveGasPrice)
      });
      setStage("Factory deployment confirmed and all configuration checks passed.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Deployment failed. No success was assumed.");
      setStage("Stopped. Review the message before trying again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section style={{ maxWidth: 760, margin: "40px auto", padding: 24, color: "#f4f5f7" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 16, flexWrap: "wrap" }}>
        <div>
          <p style={{ color: "#9ca3af", fontSize: 13, letterSpacing: 1 }}>MINTOS / DEPLOYMENT</p>
          <h1 style={{ fontSize: 30, margin: "8px 0" }}>Base Sepolia Factory</h1>
          <p style={{ color: "#aab1bd" }}>A browser-based testnet deployment. MetaMask keeps custody of your keys.</p>
        </div>
        <WalletButton />
      </div>

      <div style={{ border: "1px solid #a66b27", background: "#21190f", borderRadius: 12, padding: 16, marginTop: 24 }}>
        <strong>TESTNET ONLY — NO MAINNET DEPLOYMENT</strong>
        <p style={{ marginBottom: 0, color: "#e7d7bd" }}>This page can deploy only to Base Sepolia (chain ID 84532). It cannot deploy to Base Mainnet. DEX graduation and LP locking are not implemented yet.</p>
      </div>

      <div style={{ border: "1px solid #303744", borderRadius: 12, padding: 18, marginTop: 18 }}>
        <h2 style={{ fontSize: 18, marginTop: 0 }}>Deployment configuration</h2>
        <dl style={{ display: "grid", gridTemplateColumns: "minmax(130px, 1fr) 2fr", gap: "12px 16px", fontSize: 14 }}>
          <dt style={{ color: "#9ca3af" }}>Network</dt><dd style={{ margin: 0 }}>Base Sepolia · 84532</dd>
          <dt style={{ color: "#9ca3af" }}>Factory</dt><dd style={{ margin: 0 }}>MintOSFactory</dd>
          <dt style={{ color: "#9ca3af" }}>Virtual ETH reserve</dt><dd style={{ margin: 0 }}>5 ETH</dd>
          <dt style={{ color: "#9ca3af" }}>Net graduation target</dt><dd style={{ margin: 0 }}>10 ETH</dd>
          <dt style={{ color: "#9ca3af" }}>Trading fee</dt><dd style={{ margin: 0 }}>1% on buys and sells</dd>
          <dt style={{ color: "#9ca3af" }}>Deployer + fee recipient</dt><dd style={{ margin: 0, overflowWrap: "anywhere" }}>{APPROVED_DEPLOYER}</dd>
        </dl>
        <p style={{ color: correctWallet ? "#65d6a1" : "#e7bd76", fontSize: 14 }}>
          Wallet: {isConnected ? (correctWallet ? "Approved wallet connected" : "Wrong wallet — deployment disabled") : "Not connected"}
        </p>
        <p style={{ color: correctChain ? "#65d6a1" : "#e7bd76", fontSize: 14 }}>
          Network: {correctChain ? "Base Sepolia" : `Not on Base Sepolia${chainId ? ` (chain ${chainId})` : ""}`}
        </p>
        {!isConnected && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {connectors.map((connector) => (
              <button key={connector.uid} type="button" disabled={isConnecting} onClick={() => connect({ connector })} style={buttonStyle}>
                Connect {connector.name}
              </button>
            ))}
          </div>
        )}
        {isConnected && !correctChain && (
          <button type="button" disabled={isSwitching} onClick={() => switchChain({ chainId: baseSepolia.id })} style={buttonStyle}>
            Switch to Base Sepolia
          </button>
        )}
        {estimate && <p style={{ color: "#cbd5e1" }}>Estimated network fee: {estimate}</p>}
        <p role="status" style={{ color: "#cbd5e1", fontSize: 14 }}>{stage}</p>
        {error && <p role="alert" style={{ color: "#ff9292", overflowWrap: "anywhere" }}>{error}</p>}
        <button
          type="button"
          disabled={busy || !correctWallet || !correctChain || !walletClient}
          onClick={deployFactory}
          style={{ ...buttonStyle, width: "100%", marginTop: 8, opacity: busy || !correctWallet || !correctChain || !walletClient ? 0.5 : 1 }}
        >
          {busy ? "Working…" : "Deploy MintOSFactory on Base Sepolia"}
        </button>
        <p style={{ color: "#9ca3af", fontSize: 12, marginBottom: 0 }}>The button first estimates gas and checks the wallet balance. MetaMask must separately approve the transaction. No private key or thirdweb secret key is requested.</p>
      </div>

      {deployment && (
        <div style={{ border: "1px solid #276749", background: "#10241d", borderRadius: 12, padding: 18, marginTop: 18 }}>
          <h2 style={{ marginTop: 0 }}>Factory deployed and verified</h2>
          <p style={{ overflowWrap: "anywhere" }}>Contract: {deployment.address}</p>
          <p>Actual network fee: {deployment.gasCost} ETH</p>
          <p style={{ overflowWrap: "anywhere" }}>Transaction: {deployment.hash}</p>
          <a href={`https://sepolia.basescan.org/address/${deployment.address}`} target="_blank" rel="noreferrer" style={{ color: "#8fc7ff" }}>View factory on BaseScan Sepolia</a>
          <p style={{ overflowWrap: "anywhere" }}><a href={`https://sepolia.basescan.org/tx/${deployment.hash}`} target="_blank" rel="noreferrer" style={{ color: "#8fc7ff" }}>View deployment transaction</a></p>
          <p>Verified on-chain: 5 ETH virtual reserve, approved fee recipient, 1% fee, and 10 ETH graduation target.</p>
        </div>
      )}
    </section>
  );
}

const buttonStyle: CSSProperties = {
  border: "1px solid #586273",
  borderRadius: 9,
  background: "#202938",
  color: "#fff",
  padding: "11px 15px",
  cursor: "pointer",
  fontWeight: 600
};
