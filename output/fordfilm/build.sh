#!/bin/sh
# 打包成单文件 IIFE：file:// 双击可开，无需服务器
cd "$(dirname "$0")" || exit 1
npx --yes --registry=https://registry.npmmirror.com esbuild scene.js --bundle --format=iife \
  --alias:three=./vendor/three.module.js --alias:papercraft=. \
  --outfile=bundle.js --log-level=warning 2>&1 | grep -v "NODE_TLS\|trace-warnings" 
ls -l bundle.js | awk '{print "bundle.js", $5, "bytes"}'

# 第二镜起的多场景打包：scenes/*.js → bundle-<name>.js
for f in scenes/*.js; do
  n=$(basename "$f" .js)
  npx --yes --registry=https://registry.npmmirror.com esbuild "$f" --bundle --format=iife \
    --alias:three=./vendor/three.module.js --alias:papercraft=. \
    --outfile="bundle-$n.js" --log-level=warning 2>&1 | grep -v "NODE_TLS\|trace-warnings"
  ls -l "bundle-$n.js" | awk -v n="$n" '{print "bundle-" n ".js", $5, "bytes"}'
done
