// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {FHE, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IMLDSAVerifier, ParamSet, ML_DSA_65} from "mldsa-solidity/IMLDSAVerifier.sol";

/// @notice Minimal confidential-token interface (ERC-7984 style).
///         The vault moves encrypted amounts; balances stay ciphertexts end-to-end.
interface IConfidentialToken {
    function confidentialTransfer(address to, euint64 amount) external returns (bool);
}

/// @title CloakVest — confidential vesting with post-quantum beneficiary claims.
///
///  - Allocations are encrypted amounts of a confidential token: nobody sees who
///    gets how much (cap tables, salaries, investor unlocks stay private).
///  - Beneficiaries claim with an ML-DSA (FIPS 204) signature verified on-chain —
///    authorization that survives quantum computers, matching the decades-long
///    horizon of vesting itself.
///  - The verifier is pluggable at construction: the Solidity verifier today,
///    a thin adapter over the BSC ML-DSA precompile (0x71, Hooke fork) tomorrow —
///    same interface, no upgrade path, no admin key that could weaken verification.
///  - Auditors get selective disclosure: the company grants decryption access to
///    individual allocation amounts through the Zama ACL — compliance without
///    giving up confidentiality to the public.
contract CloakVest is ZamaBscConfig {
    struct Allocation {
        euint64 amount;        // encrypted vesting amount
        bytes32 pqKeyHash;     // keccak256 of the beneficiary's ML-DSA public key
        bytes32 companyPqKeyHash; // keccak256 of the company's ML-DSA public key — every privileged action is PQ-authorized
        address company;       // who created the allocation (display/relaying only — never authorization)
        uint64 unlockTime;     // public schedule; the amount is what stays private
        bool claimed;
        bool cancelled;
    }

    IMLDSAVerifier public immutable verifier;
    IConfidentialToken public immutable token;

    Allocation[] public allocations;
    // company => beneficiary key hash => allocation ids (for enumeration off-chain via events)
    mapping(bytes32 => uint256[]) private _byKey;

    event AllocationCreated(uint256 indexed id, address indexed company, bytes32 indexed pqKeyHash, uint64 unlockTime);
    event Claimed(uint256 indexed id, address indexed beneficiary);
    event Cancelled(uint256 indexed id);
    event AuditGranted(uint256 indexed id, address indexed auditor);

    error NotCompany();
    error NotUnlocked();
    error AlreadySettled();
    error BadKey();
    error BadSignature();

    constructor(address verifier_, address token_) {
        verifier = IMLDSAVerifier(verifier_);
        token = IConfidentialToken(token_);
    }

    /// @notice Create a vesting allocation. `encryptedAmount` is produced client-side
    ///         with the Zama SDK; the plaintext never touches the chain.
    ///         The company must fund the vault by confidential-transferring tokens to it
    ///         before beneficiaries can claim.
    /// @param companyPqKeyHash keccak256 of the company's ML-DSA public key. Registered at
    ///        creation without a signature check (a wrong key only bricks the creator's own
    ///        allocation); every later privileged action must prove it.
    function createAllocation(
        externalEuint64 encryptedAmount,
        bytes calldata inputProof,
        bytes32 pqKeyHash,
        bytes32 companyPqKeyHash,
        uint64 unlockTime
    ) external returns (uint256 id) {
        euint64 amount = FHE.fromExternal(encryptedAmount, inputProof);
        id = allocations.length;
        allocations.push(Allocation({
            amount: amount,
            pqKeyHash: pqKeyHash,
            companyPqKeyHash: companyPqKeyHash,
            company: msg.sender,
            unlockTime: unlockTime,
            claimed: false,
            cancelled: false
        }));
        _byKey[pqKeyHash].push(id);
        // the vault itself must retain access to operate on the handle at claim time
        FHE.allowThis(amount);
        // the company can always see its own allocations
        FHE.allow(amount, msg.sender);
        emit AllocationCreated(id, msg.sender, pqKeyHash, unlockTime);
    }

    /// @notice Claim an unlocked allocation with a post-quantum signature.
    /// @param publicKey  the beneficiary's raw ML-DSA public key (must hash to pqKeyHash)
    /// @param signature  ML-DSA-65 signature over the claim digest
    function claim(uint256 id, bytes calldata publicKey, bytes calldata signature) external {
        Allocation storage a = allocations[id];
        if (a.claimed || a.cancelled) revert AlreadySettled();
        if (block.timestamp < a.unlockTime) revert NotUnlocked();
        if (keccak256(publicKey) != a.pqKeyHash) revert BadKey();

        bytes32 digest = claimDigest(id, msg.sender);
        bool ok = verifier.verify(ML_DSA_65, publicKey, abi.encodePacked(digest), signature);
        if (!ok) revert BadSignature();

        a.claimed = true;
        // hand the token contract transient access to the amount handle and pay out
        FHE.allowTransient(a.amount, address(token));
        token.confidentialTransfer(msg.sender, a.amount);
        emit Claimed(id, msg.sender);
    }

    /// @notice The digest a beneficiary signs: binds chain, vault, allocation and claimant.
    function claimDigest(uint256 id, address claimant) public view returns (bytes32) {
        return keccak256(abi.encode(block.chainid, address(this), id, claimant));
    }

    /// @notice Company cancels an unclaimed allocation (e.g. employee departure) — authorized
    ///         by the company's ML-DSA signature, not msg.sender, so the power survives quantum
    ///         computers: a broken ECDSA key cannot forge a cancellation.
    ///         Tokens are NOT auto-returned (amount is encrypted); the company simply
    ///         retains the balance it never lost custody of at the token level.
    function cancel(uint256 id, bytes calldata publicKey, bytes calldata signature) external {
        Allocation storage a = allocations[id];
        if (a.claimed || a.cancelled) revert AlreadySettled();
        if (keccak256(publicKey) != a.companyPqKeyHash) revert BadKey();
        bool ok = verifier.verify(ML_DSA_65, publicKey, abi.encodePacked(actionDigest("cancel", id, address(0))), signature);
        if (!ok) revert BadSignature();
        a.cancelled = true;
        emit Cancelled(id);
    }

    /// @notice Selective disclosure: let an auditor decrypt this allocation's amount.
    ///         Authorized by the company's ML-DSA signature — a confidentiality-critical
    ///         action cannot depend on ECDSA, since forging it would silently leak amounts.
    function grantAudit(uint256 id, address auditor, bytes calldata publicKey, bytes calldata signature) external {
        Allocation storage a = allocations[id];
        if (keccak256(publicKey) != a.companyPqKeyHash) revert BadKey();
        bool ok = verifier.verify(ML_DSA_65, publicKey, abi.encodePacked(actionDigest("audit", id, auditor)), signature);
        if (!ok) revert BadSignature();
        FHE.allow(a.amount, auditor);
        emit AuditGranted(id, auditor);
    }

    /// @notice Digest a company signs for privileged actions: binds chain, vault, action, allocation.
    function actionDigest(string memory action, uint256 id, address target) public view returns (bytes32) {
        return keccak256(abi.encode(block.chainid, address(this), action, id, target));
    }

    function allocationsOf(bytes32 pqKeyHash) external view returns (uint256[] memory) {
        return _byKey[pqKeyHash];
    }

    function allocationCount() external view returns (uint256) {
        return allocations.length;
    }

    function allocationMeta(uint256 id) external view returns (
        bytes32 pqKeyHash, address company, uint64 unlockTime, bool claimed, bool cancelled
    ) {
        Allocation storage a = allocations[id];
        return (a.pqKeyHash, a.company, a.unlockTime, a.claimed, a.cancelled);
    }

    function companyKeyOf(uint256 id) external view returns (bytes32) {
        return allocations[id].companyPqKeyHash;
    }
}
