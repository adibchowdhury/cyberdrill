# Fact check: Cybersecurity module 5 (Cryptography Basics)

Date: 2026-12-23. Checked by `security`.

## Pages opened

- Lesson 1: Microsoft Learn `manage-bde status`, man7 `lsblk(8)`, RFC 2606 (`example.com` reserved).
- Lesson 2: Microsoft Learn `Get-FileHash` (SHA256 is the default), OWASP Password Storage Cheat Sheet (Argon2id, scrypt, bcrypt), the SHAttered project (practical SHA-1 collision). The SHA-256 digests of `hello` and `Hello` and the Base64 of `hello` were reproduced locally.
- Lesson 3: NIST SP 800-57 Part 1 Rev. 5 (a 2048-bit RSA key gives at most 112 bits of security; 3072 bits is the next row), OpenSSL manuals for `enc` (`-aes-256-cbc`, `-pbkdf2`, `-salt`, `-d`), `genrsa` and `rsa` (`-pubout`).
- Lesson 4: Microsoft Learn `Get-AuthenticodeSignature` and the `SignatureStatus` enumeration (Valid, UnknownError, NotSigned, HashMismatch, NotTrusted), OpenSSL `x509` manual (`-subject`, `-issuer`, `-dates`, `-noout`), CA/Browser Forum Baseline Requirements (shortening certificate lifetimes, 200 days from March 2026), RFC 5280 and RFC 6960 (certificates, CRL, OCSP).
- Lesson 5: RFC 8446 and its successor RFC 9846 (TLS 1.3), RFC 7465 (RC4 must not be used), RFC 6176 (SSL 2.0), NIST SP 800-52 Rev. 2 (TLS 1.2 minimum, TLS 1.0 and 1.1 not allowed), OpenSSL `s_client` manual, RFC 6797 (HSTS).

## Corrections

- Lesson 5, TLS versions: it said TLS 1.3 "always provides forward secrecy". RFC 8446 also defines a PSK-only resumption mode that does not. The text now says the normal key exchange uses fresh keys and gives forward secrecy, and mentions the exception.

## Confirmed without change

AES key sizes and the 16-byte block; the `openssl enc`, `genrsa`, `rsa -pubout`, `x509` and `s_client` commands and options; `Get-FileHash` default and `-Algorithm SHA256`; Authenticode status names; GCM and ChaCha20 as TLS 1.3 suites; RC4 prohibited; TLS 1.0 and 1.1 and SSL retired; 2048-bit RSA as the minimum and 3072 for longer protection; the Argon2id, scrypt and bcrypt recommendation; HSTS purpose; the Diffie-Hellman and forward-secrecy explanation.

## Could not confirm

- `lsblk -o NAME,TYPE,MOUNTPOINT` showing type `crypt` for a LUKS volume: the manual does not list type values; this is standard observed output.
- Exact wording of `manage-bde -status C:` output ("Fully Encrypted", key protectors): the page was not read in full.
- 3DES described as weak: not re-checked against a NIST page in this run.
- The "Mozilla guidelines" for the safe cipher set: the Mozilla page blocked automated access.
- The SSL 3.0 retirement (RFC 7568) was not re-opened in this run; RFC 6176 (SSL 2.0) was.
