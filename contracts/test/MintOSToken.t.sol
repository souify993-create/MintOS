// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {MintOSToken} from "../src/MintOSToken.sol";

/// @dev Plain Foundry tests; intentionally no test-framework dependency.
contract MintOSTokenTest {
    function testFixedSupplyAndDecimals() public {
        address curve = address(0xBEEF);
        MintOSToken token = new MintOSToken("MintOS Demo", "MDEMO", curve);

        require(token.totalSupply() == 1_000_000_000 ether, "wrong fixed supply");
        require(token.balanceOf(curve) == 1_000_000_000 ether, "supply not assigned to curve");
        require(token.decimals() == 18, "wrong decimals");
    }

    function testCreatorReceivesNoInitialAllocation() public {
        address creator = address(this);
        address curve = address(0xCAFE);
        MintOSToken token = new MintOSToken("Fair Launch", "FAIR", curve);

        require(token.balanceOf(creator) == 0, "creator received tokens");
        require(token.balanceOf(curve) == token.totalSupply(), "curve does not hold full supply");
    }

    function testStandardTransfersRemainAvailable() public {
        MintOSToken token = new MintOSToken("Transfer Test", "MOVE", address(this));
        address buyer = address(0x1234);
        uint256 amount = 250 ether;

        require(token.transfer(buyer, amount), "transfer failed");
        require(token.balanceOf(buyer) == amount, "recipient balance mismatch");
        require(token.balanceOf(address(this)) == token.totalSupply() - amount, "sender balance mismatch");
    }

    function testZeroInitialHolderIsRejected() public {
        try new MintOSToken("Invalid", "NOPE", address(0)) {
            revert("zero holder accepted");
        } catch (bytes memory reason) {
            require(reason.length > 0, "missing revert reason");
        }
    }
}
