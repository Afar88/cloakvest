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
  // the app uses a raw demo key in localStorage when metamask is absent
  let key = localStorage.getItem('cloakvest_demo_key')
  if (!key) {
    key = ethers.Wallet.createRandom().privateKey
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
    getItem: (k: string) => Promise.resolve(localStorage.getItem(k)),
    setItem: (k: string, v: string) => { localStorage.setItem(k, v); return Promise.resolve() },
    removeItem: (k: string) => { localStorage.removeItem(k); return Promise.resolve() },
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
