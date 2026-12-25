// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {MintOSFactory} from "../src/MintOSFactory.sol";

interface Vm {
    function startBroadcast() external;
    function stopBroadcast() external;\n    function envUint(string calldata name) external returns (uint256);\n    function envAddress(string calldata name) external returns (address);
}

/// @notice Deploys the creation-only MintOS factory to Base Sepolia.
/// @dev Deliberately refuses every other chain. Use a Foundry keystore account; never put a
///      private key or seed phrase in this repository or in frontend environment variables.
contract DeployMintOS {
    Vm private constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));

    error UnsupportedChain(uint256 actualChainId);

    event FactoryDeployed(address indexed factory, uint256 indexed chainId);

    function run() external returns (MintOSFactory factory) {
        if (block.chainid != 84532) revert UnsupportedChain(block.chainid);

        vm.startBroadcast();
        factory = new MintOSFactory(vm.envUint("MINTOS_VIRTUAL_ETH_RESERVE"), vm.envAddress("MINTOS_FEE_RECIPIENT"));
        vm.stopBroadcast();

        emit FactoryDeployed(address(factory), block.chainid);
    }
}
