// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @title MintOSToken
/// @notice Fixed-supply ERC-20 used by MintOS fair launches.
/// @dev The factory must set the bonding-curve contract as initialHolder.
///      No owner, mint function, tax, blacklist, or transfer restriction exists.
contract MintOSToken is ERC20 {
    uint256 public constant INITIAL_SUPPLY = 1_000_000_000 ether;

    error InvalidInitialHolder();

    constructor(
        string memory name_,
        string memory symbol_,
        address initialHolder
    ) ERC20(name_, symbol_) {
        if (initialHolder == address(0)) revert InvalidInitialHolder();
        _mint(initialHolder, INITIAL_SUPPLY);
    }
}
