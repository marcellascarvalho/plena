set -e; cd "$(dirname "$0")"; npx esbuild src/app.js --bundle --minify --format=esm --target=safari16.4 --outfile=../app.js --log-level=warning
