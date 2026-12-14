#!/usr/bin/env python3
"""Writes the addresses of large data centers to infrastructure/datacenters/list.conf.

Programs that pretend to be browsers usually run there, people hardly ever do. nginx doesn't pass
their visits on to the statistics (snippets/site.conf). They can still open the site.

Runs on the server once a week, see docs/deployment.md. If anything looks wrong, the old list stays.
"""
import ipaddress
import json
import os
import sys
import time
import urllib.request
from pathlib import Path

# Numbers of networks. Cloudflare, Fastly and Akamai's own are missing on purpose: people with
# "Private Relay" on an iPhone or with WARP come from there.
NETWORKS = {
    16509: "Amazon", 14618: "Amazon", 396982: "Google Cloud", 15169: "Google", 8075: "Microsoft",
    31898: "Oracle", 14061: "DigitalOcean", 63949: "Linode", 20473: "Vultr", 212238: "Datacamp",
    60068: "Datacamp", 24940: "Hetzner", 16276: "OVH", 51167: "Contabo", 12876: "Scaleway",
    45102: "Alibaba", 132203: "Tencent", 47583: "Hostinger", 60781: "Leaseweb", 9009: "M247",
}
SOURCE = "https://stat.ripe.net/data/announced-prefixes/data.json?resource=AS{}"
TARGET = Path(__file__).resolve().parent.parent / "datacenters" / "list.conf"


def prefixes(number):
    for attempt in range(3):
        try:
            with urllib.request.urlopen(SOURCE.format(number), timeout=60) as response:
                entries = json.load(response)["data"]["prefixes"]
            found = [ipaddress.ip_network(entry["prefix"]) for entry in entries]
            return [network for network in found if network.version == 4]
        except (OSError, ValueError, KeyError) as error:
            problem = error
            time.sleep(5 * (attempt + 1))
    raise SystemExit(f"datacenters: AS{number} can't be read ({problem}). The old list stays.")


def main():
    networks = []
    for number, name in NETWORKS.items():
        found = prefixes(number)
        # An empty answer is a mistake of the source, and nobody here owns a 256th of the internet.
        if not found or any(network.prefixlen < 8 or not network.is_global for network in found):
            raise SystemExit(f"datacenters: the answer for {name} looks wrong. The old list stays.")
        networks += found

    merged = list(ipaddress.collapse_addresses(networks))
    draft = TARGET.with_suffix(".new")
    draft.write_text("".join(f"{network} 1;\n" for network in merged))
    draft.chmod(0o644)
    os.replace(draft, TARGET)
    print(f"datacenters: {len(merged)} ranges")


if __name__ == "__main__":
    sys.exit(main())
