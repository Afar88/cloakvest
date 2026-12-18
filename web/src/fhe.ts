// Zama SDK wiring for BSC testnet — encrypt inputs for CloakVest, decrypt granted handles.
// viem is used only for the SDK transport layer; the app logic stays in ethers.
import { createConfig } from '@zama-fhe/sdk/viem'
import { ZamaSDK } from '@zama-fhe/sdk'
import { web } from '@zama-fhe/sdk/web'
import { bscTestnet } from '@zama-fhe/sdk/chains'
import { createPublicClient, createWalletClient, http, type WalletClient } from 'viem'
import { privateKeyToAccount } from 'viem/accounts'
import { ethers } from 'ethers'

let _sdk: ZamaSDK | null = null
let _sdkKey: string | null = null

async function buildSdk() {
  // shared demo wallet — pre-funded with testnet gas, so visitors can click straight through.
  // (testnet-only key, holds no value; users can still overwrite it in localStorage)
  let key = localStorage.getItem('cloakvest_demo_key')
  if (!key) {
    key = '0x866c694544ba39476967009fa3c2ca0b43f329b6f9d6f73306ae3561229c1368'
    localStorage.setItem('cloakvest_demo_key', key)
  }
  const account = privateKeyToAccount(key as `0x${string}`)
  const chain = {
    ...bscTestnet,
    rpcUrls: { default: { http: ['https://data-seed-prebsc-1-s1.binance.org:8545'] } },
  } as any
  const publicClient = createPublicClient({ chain, transport: http() }) as any
  const walletClient: WalletClient = createWalletClient({ account, chain, transport: http() }) as any
  const storage = {
    get: (k: string) => Promise.resolve(localStorage.getItem('zama_' + k)),
    set: (k: string, v: string) => { localStorage.setItem('zama_' + k, v); return Promise.resolve() },
    delete: (k: string) => { localStorage.removeItem('zama_' + k); return Promise.resolve() },
    getItem: (k: string) => Promise.resolve(localStorage.getItem('zama_' + k)),
    setItem: (k: string, v: string) => { localStorage.setItem('zama_' + k, v); return Promise.resolve() },
    removeItem: (k: string) => { localStorage.removeItem('zama_' + k); return Promise.resolve() },
  } as any
  return new ZamaSDK(createConfig({
    chains: [chain],
    publicClient,
    walletClient,
    storage,
    relayers: { [bscTestnet.id]: web() },
  }) as any)
}

export async function getSdk(): Promise<ZamaSDK> {
  const key = localStorage.getItem('cloakvest_demo_key') || ''
  if (!_sdk || _sdkKey !== key) {
    _sdk = await buildSdk()
    _sdkKey = key
  }
  return _sdk
}

export async function encryptInput(contractAddress: string, userAddress: string, amount: bigint) {
  const sdk = await getSdk()
  return sdk.encrypt({
    values: [{ value: amount, type: 'euint64' }],
    contractAddress: contractAddress as `0x${string}`,
    userAddress: userAddress as `0x${string}`,
  } as any)
}

export async function decryptHandle(encryptedValue: string, contractAddress: string) {
  const sdk = await getSdk()
  const out = await (sdk as any).decryption.decryptValues([{ encryptedValue, contractAddress }])
  return out[encryptedValue]
}
