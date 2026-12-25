// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";

/// @title MintOSCurveMath
/// @notice Stateless quote math shared by future MintOS buy/sell execution contracts.
/// @dev No curve parameters or graduation target are chosen here. All reserve and fee
///      parameters are supplied by the caller. Rounding follows the TypeScript simulator.
library MintOSCurveMath {
    uint256 internal constant BPS_DENOMINATOR = 10_000;

    error InvalidFee();
    error ZeroAmount();
    error ZeroReserve();
    error ZeroNetInput();
    error TradeTooSmall();
    error InsufficientTokenInventory();
    error SellExceedsTokensSold();
    error InsufficientEthReserve();

    /// @notice Quote a buy. Fee rounds down; token output rounds down.
    function quoteBuy(
        uint256 grossEthIn,
        uint256 feeBps,
        uint256 virtualEthReserve,
        uint256 virtualTokenReserve,
        uint256 realTokenInventory
    ) internal pure returns (uint256 fee, uint256 netEthIn, uint256 tokensOut) {
        if (grossEthIn == 0) revert ZeroAmount();
        if (feeBps >= BPS_DENOMINATOR) revert InvalidFee();
        if (virtualEthReserve == 0 || virtualTokenReserve == 0) revert ZeroReserve();

        fee = Math.mulDiv(grossEthIn, feeBps, BPS_DENOMINATOR);
        netEthIn = grossEthIn - fee;
        if (netEthIn == 0) revert ZeroNetInput();

        uint256 nextVirtualEth = virtualEthReserve + netEthIn;
        // ceil(k / nextVirtualEth) preserves the invariant and rounds output down.
        uint256 nextVirtualToken = Math.mulDiv(
            virtualEthReserve,
            virtualTokenReserve,
            nextVirtualEth,
            Math.Rounding.Ceil
        );
        tokensOut = virtualTokenReserve - nextVirtualToken;
        if (tokensOut == 0) revert TradeTooSmall();
        if (tokensOut > realTokenInventory) revert InsufficientTokenInventory();
    }

    /// @notice Quote a sell. Required virtual ETH reserve rounds up; fee rounds down.
    function quoteSell(
        uint256 tokensIn,
        uint256 feeBps,
        uint256 virtualEthReserve,
        uint256 virtualTokenReserve,
        uint256 tokensSold,
        uint256 realEthReserve
    ) internal pure returns (uint256 grossEthOut, uint256 fee, uint256 netEthOut) {
        if (tokensIn == 0) revert ZeroAmount();
        if (feeBps >= BPS_DENOMINATOR) revert InvalidFee();
        if (virtualEthReserve == 0 || virtualTokenReserve == 0) revert ZeroReserve();
        if (tokensIn > tokensSold) revert SellExceedsTokensSold();

        uint256 nextVirtualToken = virtualTokenReserve + tokensIn;
        uint256 nextVirtualEth = Math.mulDiv(
            virtualEthReserve,
            virtualTokenReserve,
            nextVirtualToken,
            Math.Rounding.Ceil
        );
        grossEthOut = virtualEthReserve - nextVirtualEth;
        if (grossEthOut == 0) revert TradeTooSmall();
        if (grossEthOut > realEthReserve) revert InsufficientEthReserve();

        fee = Math.mulDiv(grossEthOut, feeBps, BPS_DENOMINATOR);
        netEthOut = grossEthOut - fee;
    }
}
