// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {MintOSCurveVault} from "../src/MintOSCurveVault.sol";
import {MintOSToken} from "../src/MintOSToken.sol";

interface VmMintOSCurveVaultTest {
    function deal(address account, uint256 newBalance) external;
}

contract MintOSVaultFactoryHarness {
    function create(uint256 virtualEthReserve, uint256 target, uint256 feeBps, address feeRecipient)
        external returns (MintOSCurveVault vault, MintOSToken token)
    {
        vault = new MintOSCurveVault();
        token = new MintOSToken("Vault Test", "VTEST", address(vault));
        vault.initialize(address(token), virtualEthReserve, target, feeBps, feeRecipient);
    }
}

contract MintOSCurveVaultTradingTest {
    VmMintOSCurveVaultTest private constant vm =
        VmMintOSCurveVaultTest(address(uint160(uint256(keccak256("hevm cheat code")))));

    receive() external payable {}

    function _newVault(uint256 target) private returns (MintOSCurveVault vault, MintOSToken token) {
        MintOSVaultFactoryHarness harness = new MintOSVaultFactoryHarness();
        (vault, token) = harness.create(1 ether, target, 100, address(this));
        vm.deal(address(this), 100 ether);
    }

    function testBuyAccountsForFeeAndMovesOnlyNetEthIntoCurveReserve() public {
        (MintOSCurveVault vault, MintOSToken token) = _newVault(10 ether);
        uint256 output = vault.buy{value: 1 ether}();

        require(output > 0, "no tokens bought");
        require(vault.realEthReserve() == 0.99 ether, "wrong real reserve");
        require(vault.accruedFees() == 0.01 ether, "wrong fee");
        require(vault.tokensSold() == output, "wrong sold amount");
        require(token.balanceOf(address(this)) == output, "buyer did not receive tokens");
        require(address(vault).balance == 1 ether, "vault ETH accounting mismatch");
    }

    function testSellReturnsNetEthAndRestoresTokenInventory() public {
        (MintOSCurveVault vault, MintOSToken token) = _newVault(10 ether);
        uint256 bought = vault.buy{value: 1 ether}();
        uint256 reserveBefore = vault.realEthReserve();
        token.approve(address(vault), bought);
        uint256 balanceBefore = address(this).balance;
        uint256 netOut = vault.sell(bought);

        require(netOut > 0, "no ETH returned");
        require(vault.realEthReserve() < reserveBefore, "reserve did not decrease");
        require(vault.tokensSold() == 0, "sold token accounting not restored");
        require(token.balanceOf(address(vault)) == token.totalSupply(), "inventory not restored");
        require(address(this).balance > balanceBefore, "seller did not receive ETH");
    }

    function testGraduationStopsFurtherTradingAtExactTarget() public {
        (MintOSCurveVault vault,) = _newVault(0.99 ether);
        vault.buy{value: 1 ether}();
        require(vault.graduated(), "target did not graduate");
        require(vault.realEthReserve() == 0.99 ether, "wrong graduation reserve");

        (bool success,) = address(vault).call{value: 0.01 ether}(abi.encodeCall(vault.buy, ()));
        require(!success, "buy allowed after graduation");
    }

    function testBuyCannotOvershootGraduationTarget() public {
        (MintOSCurveVault vault,) = _newVault(0.5 ether);
        (bool success,) = address(vault).call{value: 1 ether}(abi.encodeCall(vault.buy, ()));
        require(!success, "overshoot accepted");
        require(vault.realEthReserve() == 0, "failed buy changed reserve");
        require(vault.accruedFees() == 0, "failed buy accrued fees");
    }

    function testOnlyFeeRecipientCanWithdrawAccruedFees() public {
        (MintOSCurveVault vault,) = _newVault(10 ether);
        vault.buy{value: 1 ether}();
        uint256 fees = vault.accruedFees();
        MintOSVaultAttacker attacker = new MintOSVaultAttacker();
        (bool success,) = address(attacker).call(abi.encodeCall(attacker.withdraw, (vault)));
        require(!success, "unauthorized fee withdrawal succeeded");

        uint256 balanceBefore = address(this).balance;
        vault.withdrawFees();
        require(vault.accruedFees() == 0, "fees not cleared");
        require(address(this).balance == balanceBefore + fees, "fee recipient not paid");
    }
}

contract MintOSVaultAttacker {
    function withdraw(MintOSCurveVault vault) external {
        vault.withdrawFees();
    }
}
