@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo 正在把 scene-web.js 打包成 bundle.js（免服务器版本）...
set npm_config_registry=https://registry.npmmirror.com
npx --yes esbuild@0.25.0 scene-web.js --bundle --format=iife --outfile=bundle.js --alias:three=./vendor/three.module.js --alias:papercraft=.
echo.
echo 完成。刷新 index-web.html 即可看到改动。
pause
