// Reject URLs that point at private/loopback/link-local/cloud-metadata hosts
// before a server-side fetch. Returns true only for public http(s) URLs.
// Used to block SSRF via admin-controlled fetch targets.
//
// Hosts are parsed to bytes rather than string-matched, because the same
// address has many spellings: the URL parser normalises decimal/hex/octal
// IPv4 (http://2130706433/, http://0x7f000001/, http://0177.0.0.1/) to
// dotted-quad, and rewrites every IPv6 form — including IPv4-mapped ones like
// [::ffff:169.254.169.254] — to hextets. Matching the literal host string
// would let those encodings through, so both families are decoded here.
const BLOCKED_HOSTS = new Set([
  '169.254.169.254', // AWS/GCP/Azure metadata
  'metadata.google.internal',
  'metadata',
]);

// Dotted-quad (after URL normalisation) -> [a, b, c, d], else null.
function parseIpv4(host) {
  const parts = host.replace(/\.$/, '').split('.');
  if (parts.length !== 4) return null;
  const bytes = [];
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const value = Number(part);
    if (value > 255) return null;
    bytes.push(value);
  }
  return bytes;
}

function isPrivateIpv4([a, b]) {
  if (a === 0 || a === 10 || a === 127) return true; // this-network, private, loopback
  if (a === 169 && b === 254) return true; // link-local, incl. cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // private
  if (a === 192 && b === 168) return true; // private
  return false;
}

// IPv6 literal (brackets already stripped) -> sixteen bytes, else null.
function parseIpv6(host) {
  let text = host;
  const zone = text.indexOf('%');
  if (zone > -1) text = text.slice(0, zone);
  if (text.indexOf(':') === -1) return null;
  if (!/^[0-9a-f:.]+$/i.test(text)) return null;

  const halves = text.split('::');
  if (halves.length > 2) return null;
  const toNumbers = (half) => {
    if (half === '') return [];
    const groups = half.split(':');
    const numbers = [];
    for (const group of groups) {
      if (!/^[0-9a-f]{1,4}$/i.test(group)) return null;
      numbers.push(parseInt(group, 16));
    }
    return numbers;
  };

  const head = toNumbers(halves[0]);
  const tail = halves.length === 2 ? toNumbers(halves[1]) : [];
  if (!head || !tail) return null;

  let groups = [...head, ...tail];
  if (halves.length === 2) {
    const fill = 8 - groups.length;
    if (fill < 0) return null;
    groups = [...head, ...new Array(fill).fill(0), ...tail];
  }
  if (groups.length !== 8) return null;

  const bytes = [];
  for (const group of groups) bytes.push(group >> 8, group & 0xff);
  return bytes;
}

function isPrivateIpv6(bytes) {
  const zeroThrough = (n) => bytes.slice(0, n).every((byte) => byte === 0);
  // ::ffff:0:0/96 IPv4-mapped, and the deprecated ::a.b.c.d IPv4-compatible:
  // both tunnel an IPv4 address in the last four bytes — check it as IPv4.
  if (zeroThrough(10) && ((bytes[10] === 0xff && bytes[11] === 0xff) || zeroThrough(12))) {
    return isPrivateIpv4([bytes[12], bytes[13], bytes[14], bytes[15]]);
  }
  if (zeroThrough(16)) return true; // :: unspecified
  if (zeroThrough(15) && bytes[15] === 1) return true; // ::1 loopback
  if ((bytes[0] & 0xfe) === 0xfc) return true; // fc00::/7 unique-local
  if (bytes[0] === 0xfe && (bytes[1] & 0xc0) === 0x80) return true; // fe80::/10 link-local
  return false;
}

export function isSafeExternalUrl(raw) {
  if (!raw || typeof raw !== 'string') return false;
  let parsed;
  try { parsed = new URL(raw); } catch { return false; }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return false;
  if (BLOCKED_HOSTS.has(host)) return false;
  if (host === 'localhost' || host.endsWith('.localhost')) return false;

  if (host.indexOf(':') > -1) {
    const ipv6 = parseIpv6(host);
    return !!ipv6 && !isPrivateIpv6(ipv6);
  }

  const ipv4 = parseIpv4(host);
  if (ipv4) return !isPrivateIpv4(ipv4);
  return true;
}