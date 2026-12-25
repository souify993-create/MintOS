// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {MintOSCurveVault} from "../src/MintOSCurveVault.sol";

/// @dev Exercises the creation-stage vault's initialization and custody boundaries.
contract MintOSCurveVaultUnauthorizedCaller {
    function initializeVault(MintOSCurveVault vault, address token) external {
        vault.initialize(token);
    }
}

interface VmMintOSVaultTest {
    function deal(address account, uint256 newBalance) external;
}

contract MintOSCurveVaultTest {
    VmMintOSVaultTest private constant vm =
        VmMintOSVaultTest(address(uint160(uint256(keccak256("hevm cheat code")))));
    function testFactoryCanInitializeVaultOnlyOnce() public {
        MintOSCurveVault vault = new MintOSCurveVault();
        address token = address(0xBEEF);

        vault.initialize(token);
        require(vault.token() == token, "token not initialized");

        (bool success,) = address(vault).call(
            abi.encodeCall(vault.initialize, (address(0xCAFE)))
        );
        require(!success, "vault initialized twice");
        require(vault.token() == token, "token changed after reinitialization");
    }

    function testNonFactoryCannotInitializeVault() public {
        MintOSCurveVault vault = new MintOSCurveVault();
        MintOSCurveVaultUnauthorizedCaller caller = new MintOSCurveVaultUnauthorizedCaller();

        (bool success,) = address(caller).call(
            abi.encodeCall(caller.initializeVault, (vault, address(0xBEEF)))
        );
        require(!success, "non-factory initialized vault");
        require(vault.token() == address(0), "unauthorized token was stored");
    }

    function testZeroTokenCannotInitializeVault() public {
        MintOSCurveVault vault = new MintOSCurveVault();

        (bool success,) = address(vault).call(
            abi.encodeCall(vault.initialize, (address(0)))
        );
        require(!success, "zero token accepted");
        require(vault.token() == address(0), "zero token state changed");
    }

    function testVaultRejectsDirectEthTransfers() public {
        MintOSCurveVault vault = new MintOSCurveVault();
        vm.deal(address(this), 1 wei);

        (bool success,) = address(vault).call{value: 1 wei}("");
        require(!success, "creation-stage vault accepted ETH");
        require(address(vault).balance == 0, "ETH unexpectedly held by vault");
    }

    receive() external payable {}
}
