// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {CloakVest} from "../src/CloakVest.sol";
import {IMLDSAVerifier, ParamSet} from "mldsa-solidity/IMLDSAVerifier.sol";
import {FHE, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";

/// @notice Controllable ML-DSA verifier stand-in: the vault only consumes the
///         boolean, so logic tests don't need real FIPS 204 math — that's proven
///         against the live precompile in scripts/hooke_verify.mjs.
contract MockVerifier is IMLDSAVerifier {
    bool public result;
    bytes public lastMessage;
    bytes public lastKey;

    function setResult(bool r) external {
        result = r;
    }

    function verify(ParamSet, bytes calldata, bytes calldata, bytes calldata)
        external
        view
        override
        returns (bool)
    {
        return result;
    }

    function supportsParamSet(ParamSet set) external pure override returns (bool) {
        return ParamSet.unwrap(set) <= 2;
    }

    function supportsInterface(bytes4 id) external pure returns (bool) {
        return id == type(IMLDSAVerifier).interfaceId || id == 0x01ffc9a7;
    }
}

/// @notice Records confidential transfers instead of executing them.
contract MockToken {
    address public lastTo;
    uint256 public calls;

    function confidentialTransfer(address to, bytes32) external returns (bool) {
        lastTo = to;
        calls += 1;
        return true;
    }
}

/// @notice Minimal stand-in for the Zama coprocessor/ACL/KMS contracts at the
///         chain-31337 config addresses. `trivialEncrypt` mints a deterministic
///         nonzero handle; the fallback absorbs ACL allow/allowTransient calls
///         as successful no-ops. This is plaintext-mode testing of the vault's
///         OWN logic only — encrypted-input verification is proven live on
///         BSC testnet (see README proof txs).
contract MockCoprocessor {
    function trivialEncrypt(uint256 ct, uint8 fheType) external pure returns (bytes32) {
        return keccak256(abi.encodePacked("mock-handle", ct, fheType));
    }

    fallback() external {}
}

address constant LOCAL_EXECUTOR = 0xe3a9105a3a932253A70F126eb1E3b589C643dD24;
address constant LOCAL_ACL = 0x50157CFfD6bBFA2DECe204a89ec419c23ef5755D;
address constant LOCAL_KMS = 0x901F8942346f7AB3a01F6D7613119Bca447Bb030;

contract CloakVestTest is Test {
    CloakVest vault;
    MockVerifier verifier;
    MockToken token;

    address company = address(0xC0);
    address beneficiary = address(0xBE);
    address stranger = address(0x57);

    bytes beneficiaryKey = bytes("a-fake-1952-byte-key-is-fine-for-logic-tests");
    bytes companyKey = bytes("company-pq-key-bytes");
    bytes32 keyHash;
    bytes32 companyKeyHash;
    uint64 unlock = 1000;

    function setUp() public {
        MockCoprocessor copro = new MockCoprocessor();
        bytes memory code = address(copro).code;
        vm.etch(LOCAL_EXECUTOR, code);
        vm.etch(LOCAL_ACL, code);
        vm.etch(LOCAL_KMS, code);
        verifier = new MockVerifier();
        token = new MockToken();
        vault = new CloakVest(address(verifier), address(token));
        keyHash = keccak256(beneficiaryKey);
        companyKeyHash = keccak256(companyKey);
    }

    /// @dev Zero handle + empty proof takes FHE.fromExternal's trivial-encrypt
    ///      path, served by the etched mock coprocessor. Real encrypted inputs
    ///      are exercised against the live coprocessor on BSC testnet (see README).
    function create() internal returns (uint256 id) {
        vm.prank(company);
        id = vault.createAllocation(externalEuint64.wrap(bytes32(0)), "", keyHash, companyKeyHash, unlock);
    }

    function test_create_allocation_fields() public {
        uint256 id = create();
        assertEq(id, 0);
        assertEq(vault.allocationCount(), 1);
        (bytes32 kh, address co, uint64 ut, bool claimed, bool cancelled) = vault.allocationMeta(id);
        assertEq(kh, keyHash);
        assertEq(co, company);
        assertEq(ut, unlock);
        assertFalse(claimed);
        assertFalse(cancelled);
        uint256[] memory ids = vault.allocationsOf(keyHash);
        assertEq(ids.length, 1);
        assertEq(ids[0], id);
        assertEq(vault.companyKeyOf(id), companyKeyHash);
    }

    function test_action_digest_binds_action_and_target() public {
        uint256 id = create();
        bytes32 expected = keccak256(abi.encode(block.chainid, address(vault), "cancel", id, address(0)));
        assertEq(vault.actionDigest("cancel", id, address(0)), expected);
        // a signature for cancel must not authorize audit, and vice versa
        assertTrue(vault.actionDigest("audit", id, address(0)) != expected);
        // audit digest binds the auditor
        assertTrue(vault.actionDigest("audit", id, stranger) != vault.actionDigest("audit", id, company));
    }

    function test_claim_digest_binds_context() public {
        uint256 id = create();
        bytes32 expected = keccak256(abi.encode(block.chainid, address(vault), id, beneficiary));
        assertEq(vault.claimDigest(id, beneficiary), expected);
        // different claimant or id must change the digest
        assertTrue(vault.claimDigest(id, stranger) != expected);
        assertTrue(vault.claimDigest(id + 1, beneficiary) != expected);
    }

    function test_claim_success() public {
        uint256 id = create();
        verifier.setResult(true);
        vm.warp(unlock);
        vm.prank(beneficiary);
        vault.claim(id, beneficiaryKey, bytes("sig"));
        (,,, bool claimed,) = vault.allocationMeta(id);
        assertTrue(claimed);
        assertEq(token.calls(), 1);
        assertEq(token.lastTo(), beneficiary);
    }

    function test_claim_reverts_before_unlock() public {
        uint256 id = create();
        verifier.setResult(true);
        vm.warp(unlock - 1);
        vm.prank(beneficiary);
        vm.expectRevert(CloakVest.NotUnlocked.selector);
        vault.claim(id, beneficiaryKey, bytes("sig"));
    }

    function test_claim_reverts_wrong_key() public {
        uint256 id = create();
        verifier.setResult(true);
        vm.warp(unlock);
        vm.prank(beneficiary);
        vm.expectRevert(CloakVest.BadKey.selector);
        vault.claim(id, bytes("wrong key"), bytes("sig"));
    }

    function test_claim_reverts_bad_signature() public {
        uint256 id = create();
        verifier.setResult(false);
        vm.warp(unlock);
        vm.prank(beneficiary);
        vm.expectRevert(CloakVest.BadSignature.selector);
        vault.claim(id, beneficiaryKey, bytes("sig"));
    }

    function test_claim_reverts_double_claim() public {
        uint256 id = create();
        verifier.setResult(true);
        vm.warp(unlock);
        vm.prank(beneficiary);
        vault.claim(id, beneficiaryKey, bytes("sig"));
        vm.prank(beneficiary);
        vm.expectRevert(CloakVest.AlreadySettled.selector);
        vault.claim(id, beneficiaryKey, bytes("sig"));
    }

    function test_cancel_reverts_wrong_company_key() public {
        uint256 id = create();
        verifier.setResult(true);
        vm.expectRevert(CloakVest.BadKey.selector);
        vault.cancel(id, bytes("wrong key"), bytes("sig"));
    }

    function test_cancel_reverts_bad_signature() public {
        uint256 id = create();
        verifier.setResult(false);
        vm.expectRevert(CloakVest.BadSignature.selector);
        vault.cancel(id, companyKey, bytes("sig"));
    }

    function test_cancel_blocks_claim() public {
        uint256 id = create();
        verifier.setResult(true);
        vault.cancel(id, companyKey, bytes("sig"));
        vm.warp(unlock);
        vm.prank(beneficiary);
        vm.expectRevert(CloakVest.AlreadySettled.selector);
        vault.claim(id, beneficiaryKey, bytes("sig"));
    }

    function test_cancel_twice_reverts() public {
        uint256 id = create();
        verifier.setResult(true);
        vault.cancel(id, companyKey, bytes("sig"));
        vm.expectRevert(CloakVest.AlreadySettled.selector);
        vault.cancel(id, companyKey, bytes("sig"));
    }

    function test_cancel_relayed_by_stranger_still_works() public {
        // authorization is the ML-DSA signature, not msg.sender — anyone can relay
        uint256 id = create();
        verifier.setResult(true);
        vm.prank(stranger);
        vault.cancel(id, companyKey, bytes("sig"));
        (,,,, bool cancelled) = vault.allocationMeta(id);
        assertTrue(cancelled);
    }

    function test_grant_audit_reverts_wrong_key() public {
        uint256 id = create();
        verifier.setResult(true);
        vm.expectRevert(CloakVest.BadKey.selector);
        vault.grantAudit(id, stranger, bytes("wrong key"), bytes("sig"));
    }

    function test_grant_audit_reverts_bad_signature() public {
        uint256 id = create();
        verifier.setResult(false);
        vm.expectRevert(CloakVest.BadSignature.selector);
        vault.grantAudit(id, stranger, companyKey, bytes("sig"));
    }

    function test_grant_audit_company_ok() public {
        uint256 id = create();
        verifier.setResult(true);
        vault.grantAudit(id, stranger, companyKey, bytes("sig"));
    }
}
