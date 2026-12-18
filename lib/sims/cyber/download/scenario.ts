/**
 * Module 5 scenario. Procurement downloaded a backup product's installer from a link in an email.
 * The vendor publishes the SHA-256 of the genuine installer on its own site. The file in the
 * Downloads folder was changed after it was signed, so its hash differs and Authenticode reports
 * HashMismatch. The hashes below are real digests of the `content` strings next to them, and the
 * tests recompute them. Names use example.com (RFC 2606); the certificate details are invented.
 */
export const FILE_NAME = "ExampleBackup-Setup-4.2.1.exe";
export const DOWNLOADS = "C:\\Users\\lbarnes\\Downloads";
export const FILE_PATH = `${DOWNLOADS}\\${FILE_NAME}`;
export const HOST_NAME = "PROC-LBARNES";

/** What the vendor built and signed. The vendor's site publishes its SHA-256. */
export const GENUINE_CONTENT = "ExampleBackup-Setup-4.2.1 official build, signed by Example Software Ltd\n".repeat(3);
/** What is in the Downloads folder: the same build with data added after signing. */
export const DOWNLOADED_CONTENT = `${GENUINE_CONTENT}extra payload added after signing\n`;

export const PUBLISHED_SHA256 = "5FA8E50C60CC5DFEA07F23E78C09B9804F08F6C84A982DC6688334BCE831CACE";
export const PUBLISHED_SIZE = 48_210_432;
export const DOWNLOADED_SIZE = 48_318_976;

export type HashAlgorithm = "MD5" | "SHA1" | "SHA256" | "SHA384" | "SHA512";
export const DOWNLOADED_HASHES: Record<HashAlgorithm, string> = {
  MD5: "B0C13E2DCF883DC2F573930CCD2FECA6",
  SHA1: "42357325DA7F89829054DA3AC2BFE26A487E5B45",
  SHA256: "AE677AC711A423415304216C2F4BCDBC00C18DF2D51A09AA1BB913B241A7DBF4",
  SHA384: "FE2B7031653D5248D50001C11CF2668578B064A9FDF51B75ABBDB21CF8D337C0AA25D62AD5A77BE9895AE51126041830",
  SHA512: "2BB9D4AED13524FA799FBE7461BA5BC08848AA7116CA1C31B3973A16D05E68488052CDA49A8AFCF2A893C7BDFEA547B53A3C3217B73462E2549A14B88FAF5E03",
};
export const GENUINE_HASHES: Record<HashAlgorithm, string> = {
  MD5: "22E90F8766F652DF7EF03303B8D76EF8",
  SHA1: "DED7A145500CA6875F9FE28D3259EBCD1BDB5276",
  SHA256: PUBLISHED_SHA256,
  SHA384: "2704DF77B9AAE440534712519427B8E68E2072443CC09FA1255D442507950DF39D5BFBCFDB45F376C10DD6F6380C32EC",
  SHA512: "59A0A2FFDA2F9D8AD6B4BFE817836785415BA9588F98351934AA35C37A4D8A659C12500092C0AB02D20FA40C7F1766DDDD767EAF96DDF2B2BA793064AB1657B9",
};

export type CertificateInfo = {
  id: string;
  subject: string;
  commonName: string;
  issuer: string;
  issuerName: string;
  serial: string;
  thumbprint: string;
  notBefore: string;
  notAfter: string;
  uses: string;
  role: "leaf" | "intermediate" | "root";
  note: string;
};

/** The chain behind the installer's signature. */
export const SIGNING_CHAIN: CertificateInfo[] = [
  {
    id: "signer",
    subject: "CN=Example Software Ltd, O=Example Software Ltd, L=London, C=GB",
    commonName: "Example Software Ltd",
    issuer: "CN=Example Code Signing CA 2, O=Example Trust Services, C=US",
    issuerName: "Example Code Signing CA 2",
    serial: "3A 9C 41 D7 0E 52 B8 16 7F 20 C4 59",
    thumbprint: "6B1F0C3A7E94D25A8C07B3E1F4D96A2305C8E71B",
    notBefore: "2026-03-02",
    notAfter: "2027-03-02",
    uses: "Code Signing",
    role: "leaf",
    note: "Issued to the publisher. This is the certificate the signature was made with.",
  },
  {
    id: "intermediate",
    subject: "CN=Example Code Signing CA 2, O=Example Trust Services, C=US",
    commonName: "Example Code Signing CA 2",
    issuer: "CN=Example Root CA G2, O=Example Trust Services, C=US",
    issuerName: "Example Root CA G2",
    serial: "11 7D E3 05 9A 4C 62 F0",
    thumbprint: "A40D92E7135BC68F0E21D7A9C45B8E3F62D1907C",
    notBefore: "2024-06-15",
    notAfter: "2034-06-15",
    uses: "Certificate Signing, Code Signing",
    role: "intermediate",
    note: "An intermediate CA. It signs publisher certificates so the root key can stay offline.",
  },
  {
    id: "root",
    subject: "CN=Example Root CA G2, O=Example Trust Services, C=US",
    commonName: "Example Root CA G2",
    issuer: "CN=Example Root CA G2, O=Example Trust Services, C=US",
    issuerName: "Example Root CA G2",
    serial: "00 C2 58 1E 77 AB 03 D9",
    thumbprint: "0E8D5B2A91C47F36D0A8E5129B7C43F1A6D2058E",
    notBefore: "2020-01-10",
    notAfter: "2040-01-10",
    uses: "Certificate Signing",
    role: "root",
    note: "Self-signed root. It is in this computer's Trusted Root Certification Authorities store, so the chain is trusted.",
  },
];

/** Certificate names a learner can choose from. Includes the download page's TLS chain as decoys. */
export const CERT_NAMES = [
  "Example Software Ltd",
  "Example Code Signing CA 2",
  "Example Root CA G2",
  "Example TLS CA 1",
  "downloads.example.com",
  "Example Trust Services",
];

export const SITE = {
  host: "downloads.example.com",
  url: "https://downloads.example.com/backup/4.2.1/",
  certificate: {
    subject: "CN=downloads.example.com",
    san: "DNS:downloads.example.com, DNS:www.example.com",
    issuer: "CN=Example TLS CA 1, O=Example Trust Services, C=US",
    notBefore: "2026-10-01",
    notAfter: "2027-01-01",
    chain: "Complete: leaf, Example TLS CA 1, Example Root CA G2 (trusted root)",
  },
  protocols: [
    { name: "TLS 1.3", accepted: true },
    { name: "TLS 1.2", accepted: true },
    { name: "TLS 1.1", accepted: true },
    { name: "TLS 1.0", accepted: true },
    { name: "SSL 3.0", accepted: false },
  ],
  headers: [
    "HTTP/1.1 200 OK",
    "Content-Type: text/html; charset=utf-8",
    "Server: nginx",
    "Cache-Control: no-cache",
    "X-Content-Type-Options: nosniff",
  ],
  resources: [
    { url: "https://downloads.example.com/assets/site.css", secure: true },
    { url: "https://downloads.example.com/assets/logo.png", secure: true },
    { url: "http://static.example.com/js/download-widget.js", secure: false },
  ],
};

export const VENDOR_PAGE = {
  url: "https://www.example.com/products/backup/checksums",
  lines: [
    "Example Backup Suite 4.2.1 for Windows (64-bit)",
    `File name:   ${FILE_NAME}`,
    `Size:        ${PUBLISHED_SIZE.toLocaleString("en-GB")} bytes`,
    "Released:    2026-12-08",
    `SHA-256:     ${PUBLISHED_SHA256}`,
    "",
    "This page is on the vendor's own site. Do not use a checksum from a mirror or an email.",
    "The installer is signed by Example Software Ltd.",
  ],
};
