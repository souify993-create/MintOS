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

    function initializeAgain(MintOSCurveVault vault, address token, address feeRecipient) external {
        vault.initialize(token, 1 ether, 10 ether, 100, feeRecipient);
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

    function testQuoteViewsMatchExecutedBuyAndSell() public {
        (MintOSCurveVault vault, MintOSToken token) = _newVault(10 ether);
        (uint256 buyFee, uint256 netEthIn, uint256 quotedTokensOut) = vault.quoteBuy(1 ether);
        require(buyFee == 0.01 ether, "wrong quoted buy fee");
        require(netEthIn == 0.99 ether, "wrong quoted net input");

        uint256 bought = vault.buy{value: 1 ether}(0);
        require(bought == quotedTokensOut, "buy quote mismatch");

        (uint256 grossEthOut, uint256 sellFee, uint256 quotedNetOut) = vault.quoteSell(bought);
        require(grossEthOut > sellFee, "invalid sell quote");
        require(quotedNetOut == grossEthOut - sellFee, "wrong quoted net output");

        token.approve(address(vault), bought);
        uint256 actualNetOut = vault.sell(bought, 0);
        require(actualNetOut == quotedNetOut, "sell quote mismatch");
    }

    function testBuyRevertsWhenMinimumTokensNotMet() public {
        (MintOSCurveVault vault,) = _newVault(10 ether);
        (bool success,) = address(vault).call{value: 1 ether}(
            abi.encodeCall(vault.buy, (type(uint256).max))
        );
        require(!success, "buy ignored minimum output");
        require(vault.realEthReserve() == 0, "failed slippage buy changed reserve");
    }

    function testSellRevertsWhenMinimumEthNotMet() public {
        (MintOSCurveVault vault, MintOSToken token) = _newVault(10 ether);
        uint256 bought = vault.buy{value: 1 ether}(0);
        token.approve(address(vault), bought);
        (bool success,) = address(vault).call(
            abi.encodeCall(vault.sell, (bought, type(uint256).max))
        );
        require(!success, "sell ignored minimum output");
        require(vault.tokensSold() == bought, "failed slippage sell changed sold amount");
    }

    function testBuyAccountsForFeeAndMovesOnlyNetEthIntoCurveReserve() public {
        (MintOSCurveVault vault, MintOSToken token) = _newVault(10 ether);
        uint256 output = vault.buy{value: 1 ether}(0);

        require(output > 0, "no tokens bought");
        require(vault.realEthReserve() == 0.99 ether, "wrong real reserve");
        require(vault.accruedFees() == 0.01 ether, "wrong fee");
        require(vault.tokensSold() == output, "wrong sold amount");
        require(token.balanceOf(address(this)) == output, "buyer did not receive tokens");
        require(address(vault).balance == 1 ether, "vault ETH accounting mismatch");
    }

    function testSellReturnsNetEthAndRestoresTokenInventory() public {
        (MintOSCurveVault vault, MintOSToken token) = _newVault(10 ether);
        uint256 bought = vault.buy{value: 1 ether}(0);
        uint256 reserveBefore = vault.realEthReserve();
        token.approve(address(vault), bought);
        uint256 balanceBefore = address(this).balance;
        uint256 netOut = vault.sell(bought, 0);

        require(netOut > 0, "no ETH returned");
        require(vault.realEthReserve() < reserveBefore, "reserve did not decrease");
        require(vault.tokensSold() == 0, "sold token accounting not restored");
        require(token.balanceOf(address(vault)) == token.totalSupply(), "inventory not restored");
        require(address(this).balance > balanceBefore, "seller did not receive ETH");
    }

    function testGraduationStopsFurtherTradingAtExactTarget() public {
        (MintOSCurveVault vault,) = _newVault(0.99 ether);
        vault.buy{value: 1 ether}(0);
        require(vault.graduated(), "target did not graduate");
        require(vault.realEthReserve() == 0.99 ether, "wrong graduation reserve");

        (bool success,) = address(vault).call{value: 0.01 ether}(abi.encodeCall(vault.buy, (0)));
        require(!success, "buy allowed after graduation");

        (success,) = address(vault).call(abi.encodeCall(vault.sell, (1, 0)));
        require(!success, "sell allowed after graduation");
    }

    function testInitializeCanOnlySucceedOnce() public {
        MintOSVaultFactoryHarness harness = new MintOSVaultFactoryHarness();
        (MintOSCurveVault vault, MintOSToken token) = harness.create(
            1 ether, 10 ether, 100, address(this)
        );
        (bool success,) = address(harness).call(
            abi.encodeCall(harness.initializeAgain, (vault, address(token), address(this)))
        );
        require(!success, "second initialization succeeded");
    }

    function testBuyCannotOvershootGraduationTarget() public {
        (MintOSCurveVault vault,) = _newVault(0.5 ether);
        (bool success,) = address(vault).call{value: 1 ether}(abi.encodeCall(vault.buy, (0)));
        require(!success, "overshoot accepted");
        require(vault.realEthReserve() == 0, "failed buy changed reserve");
        require(vault.accruedFees() == 0, "failed buy accrued fees");
    }

    function testRejectingFeeRecipientKeepsFeesAccrued() public {
        RejectingMintOSFeeRecipient rejecting = new RejectingMintOSFeeRecipient();
        MintOSVaultFactoryHarness harness = new MintOSVaultFactoryHarness();
        (MintOSCurveVault vault,) = harness.create(1 ether, 10 ether, 100, address(rejecting));
        vm.deal(address(this), 2 ether);
        vault.buy{value: 1 ether}(0);
        uint256 feesBefore = vault.accruedFees();

        (bool success,) = address(rejecting).call(abi.encodeCall(rejecting.withdraw, (vault)));
        require(!success, "withdrawal to rejecting recipient succeeded");
        require(vault.accruedFees() == feesBefore, "failed withdrawal cleared fees");
    }

    function testOnlyFeeRecipientCanWithdrawAccruedFees() public {
        (MintOSCurveVault vault,) = _newVault(10 ether);
        vault.buy{value: 1 ether}(0);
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

contract RejectingMintOSFeeRecipient {
    function withdraw(MintOSCurveVault vault) external {
        vault.withdrawFees();
    }

    receive() external payable {
        revert("reject ETH");
    }
}
