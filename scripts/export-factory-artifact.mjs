import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

const source = resolve("out/MintOSFactory.sol/MintOSFactory.json");
const destination = resolve("lib/generated/mintos-factory.json");
const artifact = JSON.parse(readFileSync(source, "utf8"));

if (!Array.isArray(artifact.abi) || !artifact.bytecode?.object) {
  throw new Error("Foundry factory artifact is missing ABI or deployment bytecode.");
}

const bytecode = artifact.bytecode.object.startsWith("0x")
  ? artifact.bytecode.object
  : `0x${artifact.bytecode.object}`;

if (bytecode === "0x") throw new Error("Factory deployment bytecode is empty.");

mkdirSync(dirname(destination), { recursive: true });
writeFileSync(destination, JSON.stringify({
  contractName: "MintOSFactory",
  sourceName: "contracts/src/MintOSFactory.sol",
  abi: artifact.abi,
  bytecode
}, null, 2) + "\n");

console.log(`Exported MintOSFactory ABI and ${(bytecode.length - 2) / 2} bytes of creation bytecode.`);
