// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {MintOSFactory} from "../src/MintOSFactory.sol";
import {MintOSToken} from "../src/MintOSToken.sol";
import {MintOSCurveVault} from "../src/MintOSCurveVault.sol";

/// @dev A second, unrelated caller used to verify permissionless access.
contract MintOSExternalCreator {
    function create(MintOSFactory factory) external returns (address token, address vault) {
        return factory.createToken("External Launch", "EXT");
    }
}

interface VmMintOSFactoryTest {
    function deal(address account, uint256 newBalance) external;
}

/// @dev Plain Foundry tests; intentionally no test-framework dependency.
contract MintOSFactoryTest {
    VmMintOSFactoryTest private constant vm =
        VmMintOSFactoryTest(address(uint160(uint256(keccak256("hevm cheat code")))));

    function testPermissionlessCreationAssignsAllSupplyToVault() public {
        MintOSFactory factory = new MintOSFactory(1 ether, address(this));
        (address tokenAddress, address vaultAddress) = factory.createToken("MintOS Demo", "MDEMO");

        MintOSToken token = MintOSToken(tokenAddress);
        MintOSCurveVault vault = MintOSCurveVault(payable(vaultAddress));

        require(factory.totalLaunches() == 1, "launch not counted");
        require(factory.isMintOSToken(tokenAddress), "token not registered");
        require(factory.creatorOf(tokenAddress) == address(this), "creator not recorded");
        require(factory.curveVaultOf(tokenAddress) == vaultAddress, "vault not recorded");
        require(vault.factory() == address(factory), "wrong vault factory");
        require(address(vault.token()) == tokenAddress, "vault not initialized");
        require(token.totalSupply() == 1_000_000_000 ether, "wrong supply");
        require(token.balanceOf(vaultAddress) == token.totalSupply(), "vault lacks full supply");
        require(token.balanceOf(address(this)) == 0, "creator received allocation");
    }

    function testFactoryCreatedVaultRejectsUnexpectedEth() public {
        MintOSFactory factory = new MintOSFactory(1 ether, address(this));
        (, address vaultAddress) = factory.createToken("No ETH Vault", "NEV");
        MintOSCurveVault vault = MintOSCurveVault(payable(vaultAddress));
        vm.deal(address(this), 1 wei);

        (bool success,) = vaultAddress.call{value: 1 wei}("");
        require(!success, "factory vault accepted ETH before trading exists");
        require(address(vault).balance == 0, "factory vault unexpectedly holds ETH");
    }

    function testAnyExternalAccountCanCreateAndIsRecordedAsCreator() public {
        MintOSFactory factory = new MintOSFactory(1 ether, address(this));
        MintOSExternalCreator externalCreator = new MintOSExternalCreator();

        (address tokenAddress,) = externalCreator.create(factory);

        require(factory.totalLaunches() == 1, "external launch not counted");
        require(factory.creatorOf(tokenAddress) == address(externalCreator), "wrong external creator");
        require(factory.isMintOSToken(tokenAddress), "external token not registered");
    }

    function testMultipleLaunchesAreIndependentlyRegistered() public {
        MintOSFactory factory = new MintOSFactory(1 ether, address(this));
        (address first,) = factory.createToken("First Token", "FIRST");
        (address second,) = factory.createToken("Second Token", "SECOND");

        require(first != second, "token addresses reused");
        require(factory.totalLaunches() == 2, "wrong launch count");
        require(factory.tokenAt(0) == first, "first token missing");
        require(factory.tokenAt(1) == second, "second token missing");

        address[] memory page = factory.getTokens(0, 10);
        require(page.length == 2, "wrong page length");
        require(page[0] == first && page[1] == second, "wrong page contents");
    }

    function testTokenListPaginationHandlesBoundsAndMaximumLimit() public {
        MintOSFactory factory = new MintOSFactory(1 ether, address(this));
        (address first,) = factory.createToken("First Token", "FIRST");

        address[] memory page = factory.getTokens(1, 10);
        require(page.length == 0, "out-of-range page not empty");

        page = factory.getTokens(0, 0);
        require(page.length == 0, "zero limit not empty");

        page = factory.getTokens(0, 1);
        require(page.length == 1 && page[0] == first, "first page incorrect");

        page = factory.getTokens(0, type(uint256).max);
        require(page.length == 1 && page[0] == first, "maximum limit overflowed");
    }

    function testEmptyNameIsRejected() public {
        MintOSFactory factory = new MintOSFactory(1 ether, address(this));
        try factory.createToken("", "VALID") {
            revert("empty name accepted");
        } catch (bytes memory reason) {
            require(reason.length > 0, "missing revert reason");
        }
    }

    function testEmptySymbolIsRejected() public {
        MintOSFactory factory = new MintOSFactory(1 ether, address(this));
        try factory.createToken("Valid Name", "") {
            revert("empty symbol accepted");
        } catch (bytes memory reason) {
            require(reason.length > 0, "missing revert reason");
        }
    }

    function testOverlongNameAndSymbolAreRejected() public {
        MintOSFactory factory = new MintOSFactory(1 ether, address(this));
        string memory longName = "123456789012345678901234567890123";
        string memory longSymbol = "1234567890123";

        try factory.createToken(longName, "OK") {
            revert("overlong name accepted");
        } catch (bytes memory reason) {
            require(reason.length > 0, "missing name revert reason");
        }

        try factory.createToken("OK", longSymbol) {
            revert("overlong symbol accepted");
        } catch (bytes memory reason) {
            require(reason.length > 0, "missing symbol revert reason");
        }
    }
}
