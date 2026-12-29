#!/usr/bin/env bash
set -euo pipefail

[[ $FTP_SERVER =~ ^[a-zA-Z0-9][a-zA-Z0-9.-]*$ ]] || exit 1
[[ $FTP_SERVER_DIR =~ ^[a-zA-Z0-9_./-]+$ ]] || exit 1
known_hosts=$(mktemp)
trap 'rm -f "$known_hosts"' EXIT
printf '%s\n' "$SFTP_KNOWN_HOSTS" > "$known_hosts"

{
  printf 'cd "%s"\n' "$FTP_SERVER_DIR"
  case "$1" in
    check) echo pwd ;;
    deploy) echo 'put -r dist/. .' ;;
    *) exit 1 ;;
  esac
} | sshpass -e sftp -oBatchMode=no -oConnectTimeout=20 \
  -oStrictHostKeyChecking=yes -oUserKnownHostsFile="$known_hosts" \
  -o "User=$FTP_USERNAME" -P 22 -b - "$FTP_SERVER"
