// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {MintOSToken} from "./MintOSToken.sol";
import {MintOSCurveVault} from "./MintOSCurveVault.sol";

/// @title MintOSFactory
/// @notice Permissionless creation registry for fixed-supply MintOS tokens.
/// @dev Trading configuration is immutable for the lifetime of this factory.
contract MintOSFactory {
    uint256 public constant MAX_NAME_BYTES = 32;
    uint256 public constant MAX_SYMBOL_BYTES = 12;

    uint256 public constant FEE_BPS = 100;\n    uint256 public constant GRADUATION_TARGET = 10 ether;\n    uint256 public immutable virtualEthReserve;\n    address public immutable feeRecipient;\n\n    uint256 public totalLaunches;
    mapping(address token => bool) public isMintOSToken;
    mapping(address token => address) public curveVaultOf;
    mapping(address token => address) public creatorOf;
    address[] private _tokens;

    error InvalidConfiguration();\n    error EmptyName();
    error EmptySymbol();
    error NameTooLong();
    error SymbolTooLong();

    constructor(uint256 virtualEthReserve_, address feeRecipient_) {\n        if (virtualEthReserve_ == 0 || feeRecipient_ == address(0)) revert InvalidConfiguration();\n        virtualEthReserve = virtualEthReserve_;\n        feeRecipient = feeRecipient_;\n    }\n\n    event TokenCreated(
        address indexed token,
        address indexed curveVault,
        address indexed creator,
        string name,
        string symbol,
        uint256 totalSupply
    );

    /// @notice Create a token with the full 1 billion supply assigned to its vault.
    /// @dev Anyone may call this. The caller pays only the network gas for deployment.
    function createToken(
        string calldata name_,
        string calldata symbol_
    ) external returns (address tokenAddress, address vaultAddress) {
        bytes memory nameBytes = bytes(name_);
        bytes memory symbolBytes = bytes(symbol_);

        if (nameBytes.length == 0) revert EmptyName();
        if (symbolBytes.length == 0) revert EmptySymbol();
        if (nameBytes.length > MAX_NAME_BYTES) revert NameTooLong();
        if (symbolBytes.length > MAX_SYMBOL_BYTES) revert SymbolTooLong();

        MintOSCurveVault vault = new MintOSCurveVault();
        MintOSToken token = new MintOSToken(name_, symbol_, address(vault));
        vault.initialize(address(token), virtualEthReserve, GRADUATION_TARGET, FEE_BPS, feeRecipient);

        tokenAddress = address(token);
        vaultAddress = address(vault);

        isMintOSToken[tokenAddress] = true;
        curveVaultOf[tokenAddress] = vaultAddress;
        creatorOf[tokenAddress] = msg.sender;
        _tokens.push(tokenAddress);
        totalLaunches += 1;

        emit TokenCreated(
            tokenAddress,
            vaultAddress,
            msg.sender,
            name_,
            symbol_,
            token.totalSupply()
        );
    }

    function tokenAt(uint256 index) external view returns (address) {
        return _tokens[index];
    }

    function getTokens(uint256 offset, uint256 limit) external view returns (address[] memory page) {
        uint256 length = _tokens.length;
        if (offset >= length || limit == 0) return new address[](0);

        // Subtract before adding so an untrusted, very large limit cannot overflow.
        uint256 remaining = length - offset;
        uint256 end = limit >= remaining ? length : offset + limit;

        page = new address[](end - offset);
        for (uint256 i = offset; i < end; i++) {
            page[i - offset] = _tokens[i];
        }
    }
}
