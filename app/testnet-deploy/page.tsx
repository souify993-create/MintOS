import { TestnetFactoryDeployer } from "@/components/testnet-factory-deployer";

export const metadata = {
  title: "Base Sepolia Factory Deployment | MintOS",
  description: "Testnet-only deployment of the MintOS factory."
};

export default function TestnetDeployPage() {
  return <main className="page-shell"><TestnetFactoryDeployer /></main>;
}
