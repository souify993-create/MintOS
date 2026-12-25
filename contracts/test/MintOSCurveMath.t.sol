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
}
