#!/bin/sh
opts="--full-history --diff-filter=ACMRTUXB --exclude=refs/t3/* --all HEAD"
if [ ! -t 0 ]; then
	while read -r _ local_sha _ _; do
		case "$local_sha" in
			"" | 0000000000000000000000000000000000000000) ;;
			*) opts="$opts $local_sha" ;;
		esac
	done
fi
exec gitleaks git --log-opts="$opts" --redact=100 --no-banner
