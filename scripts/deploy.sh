#!/bin/bash
# deploy CloakVest stack to BSC testnet
export PATH="$HOME/.foundry/bin:$PATH"
cd "$(dirname "$0")/.."
export DEPLOYER_KEY=0x$(cat .secrets/deployer.key)
forge script script/Deploy.s.sol \
  --rpc-url https://data-seed-prebsc-1-s1.binance.org:8545 \
  --broadcast --legacy --gas-estimate-multiplier 130 \
  -vvv 2>&1 | tee deploy.log | grep -E 'MLDSAKeyFactory|MLDSAVerifier|MockConfidential|CloakVest|error|Error' | head -10
