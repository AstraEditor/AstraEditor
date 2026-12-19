#!/usr/bin/env bash
set -euo pipefail
WORK_JDK="$PWD/.jdk-runtime"
BIN_DIR="$PWD/.jdk-bin"
rm -rf "$WORK_JDK" "$BIN_DIR"
mkdir -p "$WORK_JDK" "$BIN_DIR"
curl -fsSL "https://api.adoptium.net/v3/binary/latest/17/ga/linux/x64/jdk/hotspot/normal/eclipse" -o /tmp/jdk.tar.gz
tar -xzf /tmp/jdk.tar.gz -C "$WORK_JDK" --strip-components=1
JAVA_REAL="$(find "$WORK_JDK" -path '*/bin/java' -type f -perm -111 | head -n 1)"
ln -sfn "$JAVA_REAL" "$BIN_DIR/java"
export JAVA_HOME="$(dirname "$(dirname "$JAVA_REAL")")"
export PATH="$BIN_DIR:$JAVA_HOME/bin:$PATH"
java -version
pnpm fetch && pnpm build