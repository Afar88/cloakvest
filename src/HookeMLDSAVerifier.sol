// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IMLDSAVerifier, ParamSet, ML_DSA_65} from "mldsa-solidity/IMLDSAVerifier.sol";
import {IERC165} from "@openzeppelin/contracts/utils/introspection/IERC165.sol";

/// @notice ML-DSA verifier backed by the BSC Hooke hard-fork precompile at 0x71
///         (BEP-736) instead of Solidity bytecode. Same IMLDSAVerifier interface,
///         so CloakVest's constructor takes it unchanged — verification cost drops
///         from ~9.3M gas of Solidity execution to the precompile's fixed cost.
///         The precompile accepts exactly a 32-byte message digest (as every
///         CloakVest caller already signs), so other lengths answer false.
contract HookeMLDSAVerifier is IMLDSAVerifier {
    /// @dev the ML-DSA precompile activated by the Hooke hard fork (BEP-736)
    address internal constant PRECOMPILE = address(0x71);

    uint256 internal constant PK_LEN = 1952; // ML-DSA-65 public key
    uint256 internal constant SIG_LEN = 3309; // ML-DSA-65 signature
    uint256 internal constant MSG_LEN = 32; // digest the precompile operates on

    function verify(ParamSet set, bytes calldata publicKey, bytes calldata message, bytes calldata signature)
        external
        view
        returns (bool)
    {
        if (ParamSet.unwrap(set) != ParamSet.unwrap(ML_DSA_65)) return false;
        if (publicKey.length != PK_LEN || signature.length != SIG_LEN || message.length != MSG_LEN) return false;

        bytes memory input = abi.encodePacked(publicKey, message, signature);
        (bool ok, bytes memory out) = PRECOMPILE.staticcall(input);
        // an EOA or missing precompile answers empty — only a 32-byte word of 1 is a yes
        if (!ok || out.length != 32) return false;
        return uint256(bytes32(out)) == 1;
    }

    function supportsParamSet(ParamSet set) external pure returns (bool) {
        return ParamSet.unwrap(set) == ParamSet.unwrap(ML_DSA_65);
    }

    function supportsInterface(bytes4 interfaceId) external pure override returns (bool) {
        return interfaceId == type(IMLDSAVerifier).interfaceId || interfaceId == type(IERC165).interfaceId;
    }
}
