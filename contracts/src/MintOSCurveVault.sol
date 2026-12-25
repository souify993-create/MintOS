// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title MintOSCurveVault
/// @notice Holds the full initial token supply for a MintOS launch.
/// @dev This creation-stage vault deliberately has no trading or ETH withdrawal functions.
///      Trading and graduation will be added only after their economics and LP-lock policy
///      are finalized. The factory can initialize the token exactly once.
contract MintOSCurveVault {
    address public immutable factory;
    address public token;

    error OnlyFactory();
    error AlreadyInitialized();
    error InvalidToken();

    constructor() {
        factory = msg.sender;
    }

    function initialize(address token_) external {
        if (msg.sender != factory) revert OnlyFactory();
        if (token != address(0)) revert AlreadyInitialized();
        if (token_ == address(0)) revert InvalidToken();
        token = token_;
    }
}
