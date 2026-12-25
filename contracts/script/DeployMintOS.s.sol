// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {MintOSFactory} from "../src/MintOSFactory.sol";

interface Vm {
    function startBroadcast(address sender) external;
    function stopBroadcast() external;
    function envAddress(string calldata name) external returns (address);
}

/// @notice Deploys the MintOS factory and configured curve system to Base Sepolia.
/// @dev Deliberately refuses every other chain. The deployer and fee recipient must be the
///      same explicitly supplied public address. Use a Foundry keystore; never put a private
///      key or seed phrase in this repository or in frontend environment variables.
contract DeployMintOS {
    Vm private constant vm = Vm(address(uint160(uint256(keccak256("hevm cheat code")))));

    uint256 private constant TEST_VIRTUAL_ETH_RESERVE = 5 ether;

    error UnsupportedChain(uint256 actualChainId);
    error DeployerMustMatchFeeRecipient(address deployer, address feeRecipient);

    event FactoryDeployed(address indexed factory, uint256 indexed chainId);

    function run() external returns (MintOSFactory factory) {
        if (block.chainid != 84532) revert UnsupportedChain(block.chainid);

        address deployer = vm.envAddress("MINTOS_DEPLOYER_ADDRESS");
        address feeRecipient = vm.envAddress("MINTOS_FEE_RECIPIENT");
        if (deployer == address(0) || deployer != feeRecipient) {
            revert DeployerMustMatchFeeRecipient(deployer, feeRecipient);
        }

        vm.startBroadcast(deployer);
        factory = new MintOSFactory(TEST_VIRTUAL_ETH_RESERVE, feeRecipient);
        vm.stopBroadcast();

        emit FactoryDeployed(address(factory), block.chainid);
    }
}
