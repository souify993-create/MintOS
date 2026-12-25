// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {MintOSCurveMath} from "./MintOSCurveMath.sol";

/// @title MintOSCurveVault
/// @notice Holds a launch's fixed token supply and executes its parameterized bonding curve.
/// @dev Parameters are set once by the factory. Graduation only stops trading; DEX migration
///      and LP locking are deliberately separate, not implemented by this contract.
contract MintOSCurveVault is ReentrancyGuard {
    using SafeERC20 for IERC20;

    uint256 public constant BPS_DENOMINATOR = 10_000;

    address public immutable factory;
    IERC20 public token;
    address public feeRecipient;
    uint256 public feeBps;
    uint256 public virtualEthReserve;
    uint256 public virtualTokenReserve;
    uint256 public graduationTarget;
    uint256 public realEthReserve;
    uint256 public accruedFees;
    uint256 public tokensSold;
    bool public initialized;
    bool public graduated;

    error OnlyFactory();
    error AlreadyInitialized();
    error InvalidConfiguration();
    error InvalidToken();
    error TradingNotOpen();
    error GraduationTargetExceeded();
    error EthTransferFailed();
    error NoFeesToWithdraw();
    error SlippageExceeded();

    event Initialized(address indexed token, uint256 virtualEthReserve, uint256 graduationTarget, uint256 feeBps, address feeRecipient);
    event Bought(address indexed buyer, uint256 grossEthIn, uint256 fee, uint256 tokensOut, uint256 realEthReserve);
    event Sold(address indexed seller, uint256 tokensIn, uint256 grossEthOut, uint256 fee, uint256 netEthOut, uint256 realEthReserve);
    event FeesWithdrawn(address indexed recipient, uint256 amount);
    event Graduated(uint256 realEthReserve, uint256 tokensSold);

    constructor() {
        factory = msg.sender;
    }

    function initialize(
        address token_,
        uint256 virtualEthReserve_,
        uint256 graduationTarget_,
        uint256 feeBps_,
        address feeRecipient_
    ) external {
        if (msg.sender != factory) revert OnlyFactory();
        if (initialized) revert AlreadyInitialized();
        if (token_ == address(0)) revert InvalidToken();
        if (
            virtualEthReserve_ == 0 ||
            graduationTarget_ == 0 ||
            feeBps_ >= BPS_DENOMINATOR ||
            feeRecipient_ == address(0)
        ) revert InvalidConfiguration();

        token = IERC20(token_);
        virtualEthReserve = virtualEthReserve_;
        virtualTokenReserve = IERC20(token_).balanceOf(address(this));
        if (virtualTokenReserve == 0) revert InvalidConfiguration();
        graduationTarget = graduationTarget_;
        feeBps = feeBps_;
        feeRecipient = feeRecipient_;
        initialized = true;

        emit Initialized(token_, virtualEthReserve_, graduationTarget_, feeBps_, feeRecipient_);
    }

    /// @notice Read-only buy quote using the vault's current reserves and inventory.
    function quoteBuy(uint256 grossEthIn)
        external
        view
        returns (uint256 fee, uint256 netEthIn, uint256 tokensOut)
    {
        if (!initialized || graduated) revert TradingNotOpen();
        (fee, netEthIn, tokensOut) = MintOSCurveMath.quoteBuy(
            grossEthIn,
            feeBps,
            virtualEthReserve,
            virtualTokenReserve,
            token.balanceOf(address(this))
        );
        if (netEthIn > graduationTarget - realEthReserve) revert GraduationTargetExceeded();
    }

    /// @notice Read-only sell quote using the vault's current reserves and sold-token accounting.
    function quoteSell(uint256 tokensIn)
        external
        view
        returns (uint256 grossEthOut, uint256 fee, uint256 netEthOut)
    {
        if (!initialized || graduated) revert TradingNotOpen();
        return MintOSCurveMath.quoteSell(
            tokensIn,
            feeBps,
            virtualEthReserve,
            virtualTokenReserve,
            tokensSold,
            realEthReserve
        );
    }

    function buy(uint256 minTokensOut) external payable nonReentrant returns (uint256 tokensOut) {
        if (!initialized || graduated) revert TradingNotOpen();

        (uint256 fee, uint256 netEthIn, uint256 output) = MintOSCurveMath.quoteBuy(
            msg.value,
            feeBps,
            virtualEthReserve,
            virtualTokenReserve,
            token.balanceOf(address(this))
        );
        if (netEthIn > graduationTarget - realEthReserve) revert GraduationTargetExceeded();
        if (output < minTokensOut) revert SlippageExceeded();

        virtualEthReserve += netEthIn;
        virtualTokenReserve -= output;
        realEthReserve += netEthIn;
        accruedFees += fee;
        tokensSold += output;
        token.safeTransfer(msg.sender, output);
        tokensOut = output;

        emit Bought(msg.sender, msg.value, fee, output, realEthReserve);
        _markGraduatedIfReady();
    }

    function sell(uint256 tokensIn, uint256 minEthOut) external nonReentrant returns (uint256 netEthOut) {
        if (!initialized || graduated) revert TradingNotOpen();

        (uint256 grossEthOut, uint256 fee, uint256 netOutput) = MintOSCurveMath.quoteSell(
            tokensIn,
            feeBps,
            virtualEthReserve,
            virtualTokenReserve,
            tokensSold,
            realEthReserve
        );

        if (netOutput < minEthOut) revert SlippageExceeded();

        token.safeTransferFrom(msg.sender, address(this), tokensIn);
        virtualEthReserve -= grossEthOut;
        virtualTokenReserve += tokensIn;
        realEthReserve -= grossEthOut;
        accruedFees += fee;
        tokensSold -= tokensIn;

        (bool success,) = payable(msg.sender).call{value: netOutput}("");
        if (!success) revert EthTransferFailed();

        emit Sold(msg.sender, tokensIn, grossEthOut, fee, netOutput, realEthReserve);
        netEthOut = netOutput;
    }

    function withdrawFees() external nonReentrant {
        if (msg.sender != feeRecipient) revert OnlyFactory();
        uint256 amount = accruedFees;
        if (amount == 0) revert NoFeesToWithdraw();
        accruedFees = 0;

        (bool success,) = payable(feeRecipient).call{value: amount}("");
        if (!success) revert EthTransferFailed();
        emit FeesWithdrawn(feeRecipient, amount);
    }

    function _markGraduatedIfReady() private {
        if (realEthReserve == graduationTarget) {
            graduated = true;
            emit Graduated(realEthReserve, tokensSold);
        }
    }

    receive() external payable {
        revert TradingNotOpen();
    }
}
