/** The invented estate for the insecure-protocols project. Documentation addresses only. */
export const COMPANY = "Northwind Accounts";

export type Finding = { id: string; host: string; port: string; finding: string; answer: "replace" | "isolate" | "fine"; note: string };

/** The authorised scan of 192.0.2.0/24 and what the learner should conclude from it plus the owner notes. */
export const FINDINGS: Finding[] = [
  { id: "telnet", host: "ops-gw (192.0.2.12)", port: "23/tcp", finding: "Telnet open; 22/tcp closed", answer: "replace", note: "Jump box for two admins on Linux laptops. SSH can replace it." },
  { id: "ftp", host: "files01 (192.0.2.30)", port: "21/tcp", finding: "FTP open; 22/tcp open with key login", answer: "replace", note: "A supplier uploads price files every night with a client that also supports SFTP." },
  { id: "smb1", host: "fs-old (192.0.2.40)", port: "445/tcp", finding: "SMBv1 enabled alongside SMB 2 and 3", answer: "isolate", note: "Only the third-floor copier needs SMBv1. Its maker has ended support, so no firmware fix exists." },
  { id: "http", host: "web01 (192.0.2.50)", port: "80/tcp", finding: "HTTP answers with the full site, no redirect", answer: "replace", note: "Public site. Redirect to HTTPS." },
  { id: "tls", host: "web01 (192.0.2.50)", port: "443/tcp", finding: "TLS 1.0, 1.1 and 1.2 accepted; no TLS 1.3; no HSTS", answer: "replace", note: "The certificate is renewed by hand and nobody owns it." },
  { id: "snmp", host: "mon01 (192.0.2.60)", port: "161/udp", finding: "SNMP v2c with a community string", answer: "replace", note: "The monitoring tool supports SNMPv3." },
  { id: "ntp", host: "srv-09 (192.0.2.19)", port: "123/udp", finding: "NTP time sync to a public pool", answer: "fine", note: "Not a cleartext-credential protocol; leave it alone." },
];

export const VERDICT_LABELS: Record<string, string> = { "": "Choose", replace: "Replace with a secure protocol", isolate: "Cannot be fixed: isolate and plan retirement", fine: "Not a problem here" };

export type DnsClient = { id: string; queries: number; pattern: string; answer: "investigate" | "normal" };

/** One hour of resolver log. */
export const DNS_CLIENTS: DnsClient[] = [
  { id: "lap-114", queries: 4812, pattern: "A and TXT queries for different 50-character random labels under one domain, e.g. k3x9f0q2....t.badzone.example; large TXT answers", answer: "investigate" },
  { id: "ws-22", queries: 2950, pattern: "www.example.com and a few other well-known sites, repeated", answer: "normal" },
  { id: "srv-09", queries: 24, pattern: "pool.ntp.org, once an hour", answer: "normal" },
  { id: "prn-03", queries: 6, pattern: "the printer maker's firmware update site, once a day", answer: "normal" },
];

export const QUESTIONS = [
  {
    id: "hsts",
    prompt: "What does the HSTS header add once the site redirects HTTP to HTTPS?",
    options: [
      { id: "browser", label: "Browsers refuse to use plain HTTP for the site again, so a downgrade is harder" },
      { id: "cipher", label: "It chooses stronger cipher suites" },
      { id: "cert", label: "It renews the certificate automatically" },
    ],
    answer: "browser",
  },
  {
    id: "dnssec",
    prompt: "What does DNSSEC prove about a DNS answer?",
    options: [
      { id: "authentic", label: "It is authentic and was not altered on the way" },
      { id: "private", label: "It is encrypted so nobody can see which names you look up" },
      { id: "safe", label: "The site it points to is not malicious" },
    ],
    answer: "authentic",
  },
  {
    id: "starttls",
    prompt: "Why is STARTTLS alone not a guarantee that mail is encrypted in transit?",
    options: [
      { id: "strip", label: "An attacker on the path can strip the upgrade request, so a policy such as MTA-STS is needed" },
      { id: "slow", label: "It only works on port 25" },
      { id: "dkim", label: "It replaces DKIM signing" },
    ],
    answer: "strip",
  },
];
