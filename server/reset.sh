#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

node src/seed.js
# ponytail: sleep between lines — readline drops lines piped in a single chunk
for v in 'jslin@scu.edu' 'Jacob' 'jacoblin' 'jacoblin'; do echo "$v"; sleep 0.3; done | node src/cli/create-admin.js
exec node src/index.js
