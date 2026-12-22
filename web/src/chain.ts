// chain constants + contract interfaces for CloakVest on BSC testnet
import { ethers } from 'ethers'

export const CHAIN_ID = 97
export const RPC_URL = 'https://data-seed-prebsc-1-s1.binance.org:8545'

// filled in after deployment (scripts/deploy.sh prints these)
export const ADDRESSES = {
  verifier: '0x8A2165A291Fc83c7C2f64E5726Abd8075A3547E0',
  token: '0x1Ad412c888ABBCf34aAfed298473558c58f4Ce22',
  vest: '0x1AB8148aA5892E6f0c0D9D2F7fE4e9711B687FC7',
}

export const VEST_ABI = [
  'function createAllocation(bytes32 encryptedAmount, bytes inputProof, bytes32 pqKeyHash, bytes32 companyPqKeyHash, uint64 unlockTime) returns (uint256)',
  'function claim(uint256 id, bytes publicKey, bytes signature)',
  'function cancel(uint256 id, bytes publicKey, bytes signature)',
  'function grantAudit(uint256 id, address auditor, bytes publicKey, bytes signature)',
  'function claimDigest(uint256 id, address claimant) view returns (bytes32)',
  'function actionDigest(string action, uint256 id, address target) view returns (bytes32)',
  'function allocationMeta(uint256 id) view returns (bytes32 pqKeyHash, address company, uint64 unlockTime, bool claimed, bool cancelled)',
  'function allocations(uint256) view returns (bytes32 amount, bytes32 pqKeyHash, address company, uint64 unlockTime, bool claimed, bool cancelled)',
  'function allocationCount() view returns (uint256)',
  'function allocationsOf(bytes32 pqKeyHash) view returns (uint256[])',
  'event AllocationCreated(uint256 indexed id, address indexed company, bytes32 indexed pqKeyHash, uint64 unlockTime)',
]

export const TOKEN_ABI = [
  'function mint(address to, bytes32 encryptedAmount, bytes inputProof)',
  'function confidentialTransfer(address to, bytes32 amount) returns (bool)',
  'function balanceHandle(address who) view returns (bytes32)',
]

export function provider() {
  return new ethers.JsonRpcProvider(RPC_URL)
}

export async function signer(): Promise<ethers.Signer> {
  // prefer an injected wallet; fall back to a demo key in localStorage
  if ((window as any).ethereum) {
    const bp = new ethers.BrowserProvider((window as any).ethereum)
    await bp.send('eth_requestAccounts', [])
    return bp.getSigner()
  }
  let key = localStorage.getItem('cloakvest_demo_key')
  if (!key) {
    // shared testnet-only demo wallet, pre-funded with test gas — visitors click straight through
    key = '0x866c694544ba39476967009fa3c2ca0b43f329b6f9d6f73306ae3561229c1368'
    localStorage.setItem('cloakvest_demo_key', key)
  }
  return new ethers.Wallet(key, provider())
}
