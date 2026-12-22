#!/usr/bin/env bash
# Keeps the firewall's Cloudflare lists current. Port 443 accepts only the addresses in the ipsets cloudflare4 and
# cloudflare6 (see deploy/README.md), so a range Cloudflare adds and we do not know would be locked out.
#
# Runs as root from refresh-cloudflare-ips.timer. Safe to run by hand. It adds new ranges before removing old ones,
# changes the saved and the running firewall alike, and leaves everything as it is when Cloudflare's answer looks
# wrong (a failed download, or a count outside the usual range), so an empty list can never close the site.
set -euo pipefail

FW="${FIREWALL_CMD:-firewall-cmd}"
BASE="${CF_IPS_BASE:-https://www.cloudflare.com}"
d="$(mktemp -d)"
trap 'rm -rf "$d"' EXIT

# refresh <ipset> <list url> <min ranges> <max ranges>
refresh() {
  local set="$1" url="$2" min="$3" max="$4" n scope
  curl -fsS --max-time 30 "$url" | grep -E '^[0-9a-fA-F:.]+/[0-9]+$' | sort -u >"$d/$set.new" || true
  n="$(wc -l <"$d/$set.new")"
  if [ "$n" -lt "$min" ] || [ "$n" -gt "$max" ]; then
    echo "$set: got $n ranges from Cloudflare, expected $min to $max: leaving the firewall alone" >&2
    return 1
  fi
  "$FW" --permanent --ipset="$set" --get-entries | sort -u >"$d/$set.old"
  comm -13 "$d/$set.old" "$d/$set.new" >"$d/$set.add"
  comm -23 "$d/$set.old" "$d/$set.new" >"$d/$set.del"
  if [ ! -s "$d/$set.add" ] && [ ! -s "$d/$set.del" ]; then
    echo "$set: unchanged ($n ranges)"
    return 0
  fi
  for scope in --permanent ""; do
    # $scope is empty for the running firewall, so it must stay unquoted
    if [ -s "$d/$set.add" ]; then "$FW" $scope --ipset="$set" --add-entries-from-file="$d/$set.add" >/dev/null; fi
    if [ -s "$d/$set.del" ]; then "$FW" $scope --ipset="$set" --remove-entries-from-file="$d/$set.del" >/dev/null; fi
  done
  echo "$set: now $n ranges (+$(wc -l <"$d/$set.add"), -$(wc -l <"$d/$set.del"))"
}

status=0
refresh cloudflare4 "$BASE/ips-v4" 10 30 || status=1
refresh cloudflare6 "$BASE/ips-v6" 4 15 || status=1
exit "$status"
