#!/usr/bin/env bash
set -euo pipefail
bash tests/local-db.sh node --import tsx --experimental-test-coverage --test-coverage-lines=90 --test-coverage-branches=95 \
  --test-coverage-include='src/**/*.ts' --test-coverage-exclude='**/*.test.ts' \
  --test-reporter=spec --test-reporter-destination=stdout \
  --test-reporter=./tests/gate.mjs --test-reporter-destination=stderr \
  --test src/*.test.ts tests/database.mjs tests/rls.mjs tests/startup.mjs
