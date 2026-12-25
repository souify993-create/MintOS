// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {MintOSCurveMath} from "../src/MintOSCurveMath.sol";

contract MintOSCurveMathTest {
    uint256 private constant WAD = 1 ether;

    function testBuyQuoteUsesFeeAndRoundsTokenOutputDown() public pure {
        (uint256 fee, uint256 net, uint256 tokensOut) = MintOSCurveMath.quoteBuy(
            1 ether, 100, 10 ether, 1_000 ether, 1_000 ether
        );
        require(fee == 0.01 ether, "wrong buy fee");
        require(net == 0.99 ether, "wrong net input");
        require(tokensOut == 90_081_892_629_663_330_300, "wrong buy output");
    }

    function testSellQuoteUsesFeeAndKeepsEthReserveSolvent() public pure {
        (uint256 gross, uint256 fee, uint256 net) = MintOSCurveMath.quoteSell(
            50 ether, 100, 11 ether, 1_000 ether, 50 ether, 1 ether
        );
        require(gross == 523_809_523_809_523_809, "wrong gross output");
        require(fee == 5_238_095_238_095_238, "wrong sell fee");
        require(net == gross - fee, "wrong net output");
        require(gross <= 1 ether, "reserve insolvency");
    }

    function testZeroFeeIsSupported() public pure {
        (uint256 fee, uint256 net, uint256 tokensOut) = MintOSCurveMath.quoteBuy(
            WAD, 0, 10 ether, 1_000 ether, 1_000 ether
        );
        require(fee == 0 && net == WAD && tokensOut > 0, "zero fee quote failed");
    }

    function testFeeCannotReachOneHundredPercent() public {
        (bool success,) = address(this).call(abi.encodeCall(this.buyWithInvalidFee, ()));
        require(!success, "invalid fee accepted");
    }

    function buyWithInvalidFee() external pure {
        MintOSCurveMath.quoteBuy(1 ether, 10_000, 10 ether, 1_000 ether, 1_000 ether);
    }

    function testSellCannotExceedPreviouslySoldTokens() public {
        (bool success,) = address(this).call(abi.encodeCall(this.sellTooManyTokens, ()));
        require(!success, "oversell accepted");
    }

    function sellTooManyTokens() external pure {
        MintOSCurveMath.quoteSell(2 ether, 100, 10 ether, 1_000 ether, 1 ether, 1 ether);
    }
    /// @dev Fuzz the invariant-preserving buy rounding across a broad bounded range.
    function testFuzzBuyRoundingNeverBreaksInvariant(
        uint96 grossSeed,
        uint96 virtualEthSeed,
        uint96 virtualTokenSeed,
        uint16 feeSeed
    ) public pure {
        uint256 gross = uint256(grossSeed) % 1e18 + 1e18;
        uint256 virtualEth = uint256(virtualEthSeed) % 1e18 + 1e18;
        uint256 virtualToken = uint256(virtualTokenSeed) % 1e18 + 1e18;
        uint256 feeBps = uint256(feeSeed) % 10_000;

        (uint256 fee, uint256 net, uint256 tokensOut) = MintOSCurveMath.quoteBuy(
            gross, feeBps, virtualEth, virtualToken, virtualToken
        );
        require(fee + net == gross, "buy fee accounting mismatch");
        require(fee <= gross && net > 0, "invalid buy fee split");

        uint256 nextVirtualEth = virtualEth + net;
        uint256 nextVirtualToken = virtualToken - tokensOut;
        require(tokensOut > 0 && tokensOut < virtualToken, "invalid buy output");
        require(
            nextVirtualEth * nextVirtualToken >= virtualEth * virtualToken,
            "buy reduced invariant"
        );
    }

    /// @dev Fuzz sell rounding and ensure the quote never exceeds real ETH custody.
    function testFuzzSellRoundingPreservesInvariantAndSolvency(
        uint96 virtualEthSeed,
        uint96 virtualTokenSeed,
        uint16 feeSeed
    ) public pure {
        uint256 virtualEth = uint256(virtualEthSeed) % (1e24 - 1) + 2;
        uint256 virtualToken = uint256(virtualTokenSeed) % 1e24 + 1;
        uint256 feeBps = uint256(feeSeed) % 10_000;
        uint256 tokensIn = virtualToken;

        (uint256 gross, uint256 fee, uint256 net) = MintOSCurveMath.quoteSell(
            tokensIn, feeBps, virtualEth, virtualToken, tokensIn, virtualEth
        );

        uint256 nextVirtualToken = virtualToken + tokensIn;
        uint256 nextVirtualEth = virtualEth - gross;
        require(gross > 0 && gross <= virtualEth, "invalid sell gross output");
        require(fee <= gross && net == gross - fee, "invalid sell fee accounting");
        require(fee + net == gross, "sell proceeds do not reconcile");
        require(
            nextVirtualEth * nextVirtualToken >= virtualEth * virtualToken,
            "sell reduced invariant"
        );
    }

    function testBuyRejectsInsufficientTokenInventory() public {
        (bool success,) = address(this).call(abi.encodeCall(this.buyWithInsufficientInventory, ()));
        require(!success, "buy exceeded vault inventory");
    }

    function buyWithInsufficientInventory() external pure {
        MintOSCurveMath.quoteBuy(1 ether, 100, 10 ether, 1_000 ether, 1);
    }

    function testSellRejectsInsufficientEthReserve() public {
        (bool success,) = address(this).call(abi.encodeCall(this.sellWithInsufficientReserve, ()));
        require(!success, "sell exceeded ETH reserve");
    }

    function sellWithInsufficientReserve() external pure {
        MintOSCurveMath.quoteSell(50 ether, 100, 11 ether, 1_000 ether, 50 ether, 0.1 ether);
    }

    function testBuyRejectsZeroAmount() public {
        (bool success,) = address(this).call(abi.encodeCall(this.buyWithZeroAmount, ()));
        require(!success, "zero-amount buy accepted");
    }

    function buyWithZeroAmount() external pure {
        MintOSCurveMath.quoteBuy(0, 100, 10 ether, 1_000 ether, 1_000 ether);
    }

    function testSellRejectsZeroAmount() public {
        (bool success,) = address(this).call(abi.encodeCall(this.sellWithZeroAmount, ()));
        require(!success, "zero-amount sell accepted");
    }

    function sellWithZeroAmount() external pure {
        MintOSCurveMath.quoteSell(0, 100, 10 ether, 1_000 ether, 0, 1 ether);
    }

    function testBuyRejectsZeroVirtualReserve() public {
        (bool success,) = address(this).call(abi.encodeCall(this.buyWithZeroReserve, ()));
        require(!success, "zero virtual reserve accepted");
    }

    function buyWithZeroReserve() external pure {
        MintOSCurveMath.quoteBuy(1 ether, 100, 0, 1_000 ether, 1_000 ether);
    }

}
