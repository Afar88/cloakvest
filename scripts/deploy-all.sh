#!/bin/bash
# One-shot: deploy contracts to BSC testnet, wire addresses into webapp, push, deploy web.
set -e
export PATH="$HOME/.foundry/bin:$PATH"
cd "$(dirname "$0")/.."

RPC=https://data-seed-prebsc-1-s1.binance.org:8545
export DEPLOYER_KEY=0x$(cat .secrets/deployer.key)

echo "== deploying contracts"
OUT=$(forge script script/Deploy.s.sol --rpc-url $RPC --broadcast --legacy --gas-estimate-multiplier 130 2>&1)
echo "$OUT" | tail -3
# parse addresses from forge logs (logs emitted in deploy order)
VERIFIER=$(echo "$OUT" | grep -oE "MLDSAVerifier: 0x[a-fA-F0-9]{40}' | head -1 | awk '{print $2}')
TOKEN=$(echo "$OUT" | grep -oE "MockConfidentialToken: 0x[a-fA-F0-9]{40}' | head -1 | awk '{print $2}')
VEST=$(echo "$OUT" | grep -oE "CloakVest: 0x[a-fA-F0-9]{40}' | head -1 | awk '{print $2}')
if [ -z "$VEST" ]; then
  # fallback: parse broadcast json
  python3 - <<'PY'
import json
d = json.load(open('broadcast/Deploy.s.sol/97/run-latest.json'))
addrs = [t['contractAddress'] for t in d['transactions'] if t.get('contractAddress')]
print('factory:', addrs[0]); print('verifier:', addrs[1]); print('token:', addrs[2]); print('vest:', addrs[3])
PY
  VERIFIER=$(python3 -c "import json; d=json.load(open('broadcast/Deploy.s.sol/97/run-latest.json')); print(d['transactions'][1]['contractAddress'])")
  TOKEN=$(python3 -c "import json; d=json.load(open('broadcast/Deploy.s.sol/97/run-latest.json')); print(d['transactions'][2]['contractAddress'])")
  VEST=$(python3 -c "import json; d=json.load(open('broadcast/Deploy.s.sol/97/run-latest.json')); print(d['transactions'][3]['contractAddress'])")
fi
echo "verifier=$VERIFIER token=$TOKEN vest=$VEST"
python3 - "$VERIFIER" "$TOKEN" "$VEST" <<'PY'
import sys, re
v, t, vest = sys.argv[1], sys.argv[2], sys.argv[3]
p = 'web/src/chain.ts'
s = open(p).read()
s = re.sub(r"verifier: '[^']*'", f"verifier: '{v}'", s)
s = re.sub(r"token: '[^']*'", f"token: '{t}'", s)
s = re.sub(r"vest: '[^']*'", f"vest: '{vest}'", s)
open(p, 'w').write(s)
print('chain.ts updated')
PY
cd web && npx vite build 2>&1 | tail -1
cd ..
git add -A && git commit -qm "deploy: BSC testnet contracts wired into webapp" || true
git push -q origin HEAD:main
echo "== deployed. vest=$VEST"
