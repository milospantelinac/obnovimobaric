import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { BlockList, isIPv6 } from 'node:net';
import { Injectable } from '@nestjs/common';
import { Reader, type Response } from 'mmdb-lib';

const LIST = '@ip-location-db/geo-whois-asn-country-mmdb/geo-whois-asn-country.mmdb';

/** Networks inside houses, companies and Docker. The list names the country of their registrar. */
const PRIVATE = new BlockList();
for (const [address, prefix] of [
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.168.0.0', 16],
] as const) {
  PRIVATE.addSubnet(address, prefix, 'ipv4');
}
PRIVATE.addAddress('::1', 'ipv6');
PRIVATE.addSubnet('fc00::', 7, 'ipv6');
PRIVATE.addSubnet('fe80::', 10, 'ipv6');

/**
 * The country of an address, from a list that is part of the application. No address is ever sent to
 * another service. The list ages slowly; a newer one comes with an update of the package.
 */
@Injectable()
export class CountryFinder {
  private reader: Reader<Response> | null = null;

  find(address: string): string | null {
    if (PRIVATE.check(address, isIPv6(address) ? 'ipv6' : 'ipv4')) return null;
    // Read when the first visitor arrives, so that command line tools don't carry 8 MB around.
    this.reader ??= new Reader<Response>(
      readFileSync(createRequire(import.meta.url).resolve(LIST)),
    );
    const entry = this.reader.get(address) as { country_code?: string } | null;
    const code = entry?.country_code;
    return code && /^[A-Z]{2}$/.test(code) && code !== 'ZZ' ? code : null;
  }
}
