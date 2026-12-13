#!/bin/sh
# nginx writes the whole address of a visitor into its error messages, and what they searched for. Its
# configuration can't change that. The privacy policy promises shortened addresses, so both are cut on
# the way out.
set -eu

rm -f /tmp/error.pipe
mkfifo -m 600 /tmp/error.pipe
sed -u -E \
  -e 's/(client: [0-9]+\.[0-9]+\.[0-9]+)\.[0-9]+/\1.0/g' \
  -e 's/(client: [0-9a-fA-F]+:[0-9a-fA-F]+:[0-9a-fA-F]+):[0-9a-fA-F:.]*/\1::/g' \
  -e 's/\?[^ "]*//g' \
  < /tmp/error.pipe >&2 &
