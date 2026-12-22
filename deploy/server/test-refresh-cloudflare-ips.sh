#!/usr/bin/env bash
# Runs refresh-cloudflare-ips.sh against a stand-in for firewall-cmd and local files for Cloudflare's lists.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
mkdir -p "$T/cf" "$T/state/perm" "$T/state/run" "$T/bin"

# firewall-cmd [--permanent] --ipset=NAME (--get-entries | --add-entries-from-file=F | --remove-entries-from-file=F)
cat >"$T/bin/firewall-cmd" <<'STUB'
#!/usr/bin/env bash
scope=run set="" op="" file=""
for a in "$@"; do case "$a" in
  --permanent) scope=perm ;; --ipset=*) set="${a#*=}" ;; --get-entries) op=get ;;
  --add-entries-from-file=*) op=add file="${a#*=}" ;; --remove-entries-from-file=*) op=del file="${a#*=}" ;; esac; done
f="$STATE/$scope/$set"; touch "$f"
case "$op" in
  get) cat "$f" ;;
  add) cat "$file" >>"$f"; sort -u -o "$f" "$f" ;;
  del) grep -vxFf "$file" "$f" >"$f.tmp" || true; mv "$f.tmp" "$f" ;;
esac
STUB
chmod +x "$T/bin/firewall-cmd"
export STATE="$T/state" FIREWALL_CMD="$T/bin/firewall-cmd" CF_IPS_BASE="file://$T/cf"

fails=0
check() { if [ "$2" = "$3" ]; then echo "ok   $1"; else echo "FAIL $1: got '$2', want '$3'"; fails=$((fails + 1)); fi; }
lists() { # <v4 count> <v6 count>
  for i in $(seq 1 "$1"); do echo "10.$i.0.0/16"; done >"$T/cf/ips-v4"
  for i in $(seq 1 "$2"); do echo "2001:db8:$i::/48"; done >"$T/cf/ips-v6"
}
count() { wc -l <"$STATE/$1/$2" | tr -d ' '; }
run() { "$here/refresh-cloudflare-ips.sh" >"$T/out" 2>&1 && echo 0 || echo $?; }

lists 15 7
check "first run succeeds" "$(run)" 0
check "saved v4 list" "$(count perm cloudflare4)" 15
check "running v4 list" "$(count run cloudflare4)" 15
check "saved v6 list" "$(count perm cloudflare6)" 7

run >/dev/null
check "a second run changes nothing" "$(grep -c unchanged "$T/out")" 2

lists 16 7; sed -i '1d' "$T/cf/ips-v4"; echo "10.99.0.0/16" >>"$T/cf/ips-v4"   # one range replaced, one added
check "a changed list succeeds" "$(run)" 0
check "saved list follows Cloudflare" "$(sort "$STATE/perm/cloudflare4" | md5sum)" "$(sort "$T/cf/ips-v4" | md5sum)"
check "running list follows Cloudflare" "$(sort "$STATE/run/cloudflare4" | md5sum)" "$(sort "$T/cf/ips-v4" | md5sum)"

: >"$T/cf/ips-v4"
check "an empty answer is refused" "$(run)" 1
check "and the list is left alone" "$(count perm cloudflare4)" 16

echo "<html>blocked</html>" >"$T/cf/ips-v4"
check "a non-list answer is refused" "$(run)" 1
check "and the running list is left alone" "$(count run cloudflare4)" 16

rm "$T/cf/ips-v4"
check "a failed download is refused" "$(run)" 1
check "and the list is still left alone" "$(count perm cloudflare4)" 16

lists 15 7
check "it recovers once Cloudflare answers again" "$(run)" 0

[ "$fails" -eq 0 ] && echo "all passed" || { echo "$fails failed"; exit 1; }
