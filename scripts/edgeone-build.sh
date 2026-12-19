#!/usr/bin/env bash
set -euo pipefail
JDK_DIR="$PWD/.jdk"
mkdir -p "$JDK_DIR/bin"
curl -fsSL "https://api.adoptium.net/v3/binary/latest/17/ga/linux/x64/jdk/hotspot/normal/eclipse" -o /tmp/jdk.tar.gz
tar -xzf /tmp/jdk.tar.gz -C "$JDK_DIR" --strip-components=1
JAVA_REAL="$(find "$JDK_DIR" -type f -name java -perm -111 | head -n 1)"
ln -sf "$JAVA_REAL" "$JDK_DIR/bin/java"
export JAVA_HOME="$JDK_DIR" PATH="$JDK_DIR/bin:$PATH"
java -version
pnpm fetch && pnpm build