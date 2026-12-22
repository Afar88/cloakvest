// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {HookeMLDSAVerifier} from "../src/HookeMLDSAVerifier.sol";
import {IMLDSAVerifier, ParamSet, ML_DSA_65, ML_DSA_44} from "mldsa-solidity/IMLDSAVerifier.sol";

/// @notice Negative-path tests run anywhere. The positive path is impossible in
///         a local EVM (no precompile at 0x71 — the call returns empty, which the
///         verifier must correctly read as "no"), and is instead proven against
///         live BSC testnet: scripts/pq_proof.mjs emits the real verification txs
///         linked in the README, with gas costs in the hundreds of thousands
///         instead of the Solidity verifier's ~9.3M.
contract HookeMLDSAVerifierTest is Test {
    HookeMLDSAVerifier v;

    function setUp() public {
        v = new HookeMLDSAVerifier();
    }

    function test_supports_only_ml_dsa_65() public view {
        assertTrue(v.supportsParamSet(ML_DSA_65));
        assertFalse(v.supportsParamSet(ML_DSA_44));
        assertFalse(v.supportsParamSet(ParamSet.wrap(7)));
    }

    function test_erc165() public view {
        assertTrue(v.supportsInterface(type(IMLDSAVerifier).interfaceId));
        assertTrue(v.supportsInterface(0x01ffc9a7));
        assertFalse(v.supportsInterface(0xffffffff));
    }

    function test_wrong_lengths_answer_false_not_revert() public view {
        bytes memory pk = new bytes(1952);
        bytes memory sig = new bytes(3309);
        bytes memory msg32 = new bytes(32);
        assertFalse(v.verify(ML_DSA_65, new bytes(100), msg32, sig));
        assertFalse(v.verify(ML_DSA_65, pk, msg32, new bytes(100)));
        assertFalse(v.verify(ML_DSA_65, pk, new bytes(100), sig)); // precompile digests are exactly 32 bytes
        assertFalse(v.verify(ML_DSA_65, pk, new bytes(0), sig));
    }

    function test_wrong_param_set_false() public view {
        bytes memory pk = new bytes(1952);
        bytes memory sig = new bytes(3309);
        bytes memory msg32 = new bytes(32);
        assertFalse(v.verify(ML_DSA_44, pk, msg32, sig));
    }

    function test_valid_shape_but_garbage_sig_false_no_revert() public view {
        // correct lengths, garbage content — locally the precompile is absent so this
        // doubles as the missing-precompile-must-not-revert test; on-chain the same
        // input is a malformed signature, which must also answer false
        bytes memory pk = new bytes(1952);
        bytes memory sig = new bytes(3309);
        bytes memory msg32 = new bytes(32);
        sig[0] = 0x01;
        assertFalse(v.verify(ML_DSA_65, pk, msg32, sig));
    }

    function test_missing_precompile_is_false_not_revert() public view {
        // chain-31337 has no 0x71 precompile: the staticcall hits empty code and
        // returns empty data — the verifier must read that as "no", never revert
        bytes memory pk = new bytes(1952);
        bytes memory sig = new bytes(3309);
        bytes memory msg32 = new bytes(32);
        assertFalse(v.verify(ML_DSA_65, pk, msg32, sig));
    }
}
