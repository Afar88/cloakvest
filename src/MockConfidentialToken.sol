// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaMultiChainConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @notice Minimal confidential token for demo purposes (ERC-7984 style):
///         balances are encrypted; transfers move ciphertexts. Stands in for
///         cUSDC in the demo flow — same confidential-transfer pattern.
contract MockConfidentialToken is ZamaMultiChainConfig {
    string public constant name = "Confidential Vest Token";
    string public constant symbol = "cVEST";
    uint8 public constant decimals = 6;

    mapping(address => euint64) private _balances;

    event Minted(address indexed to);
    event ConfidentialTransfer(address indexed from, address indexed to);

    /// @notice mint with an encrypted amount — demo faucet
    function mint(address to, externalEuint64 encryptedAmount, bytes calldata inputProof) external {
        euint64 amount = FHE.fromExternal(encryptedAmount, inputProof);
        euint64 bal = _balances[to];
        if (FHE.isInitialized(bal)) {
            bal = FHE.add(bal, amount);
        } else {
            bal = amount;
        }
        _balances[to] = bal;
        FHE.allowThis(bal);
        FHE.allow(bal, to);
        emit Minted(to);
    }

    /// @notice move an encrypted amount from the caller's own encrypted balance.
    ///         callers must allowTransient the handle for this contract first.
    function confidentialTransfer(address to, euint64 amount) external returns (bool) {
        euint64 fromBal = _balances[msg.sender];
        require(FHE.isInitialized(fromBal), "no balance");
        euint64 newFrom = FHE.sub(fromBal, amount);
        euint64 newTo = FHE.isInitialized(_balances[to]) ? FHE.add(_balances[to], amount) : amount;
        _balances[msg.sender] = newFrom;
        _balances[to] = newTo;
        FHE.allowThis(newFrom);
        FHE.allow(newFrom, msg.sender);
        FHE.allowThis(newTo);
        FHE.allow(newTo, to);
        emit ConfidentialTransfer(msg.sender, to);
        return true;
    }

    function balanceHandle(address who) external view returns (euint64) {
        return _balances[who];
    }
}
