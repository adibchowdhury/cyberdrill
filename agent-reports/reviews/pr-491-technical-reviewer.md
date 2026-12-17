[technical-reviewer] verdict: PASS
commit: 8b0304efedcfc01ef8f8cac3bb4d1cf20f04dbfa

File: content/lessons/cybersecurity/50-encryption-and-key-management.md (only file changed; no visuals).
Curriculum fit: module 50 "Encryption and Key Management", all five lesson titles match the JSON exactly and in order; every lesson has intro, Key ideas, In practice, Common mistakes, Key terms. Cross-references to modules 4, 5, 6, 28, 46, 48, 49, 52, 54, 55 point at the right topics in cybersecurity.json.
Accuracy checked (from knowledge of NIST SP 800-57, FIPS 140-3, TLS RFCs, vendor docs; Microsoft Learn was not reachable): the three data states; TLS 1.2/1.3 and retiring SSL/TLS 1.0/1.1; AES-GCM as authenticated encryption; BitLocker, LUKS, FileVault; TDE protects files and backups but not from DBAs; envelope encryption; KMS/HSM/CMK/BYOK distinction; FIPS 140-3; X.509, ACME, CRL/OCSP, CT logs; RSA 2048+/ECDSA P-256/SHA-256; Get-BitLockerVolume, manage-bde -status, lsblk -f showing crypto_LUKS, the openssl s_client commands and flags are all correct.
Teaching quality is clear for a beginner, no invented statistics. The "industry has agreed further reductions" note on certificate lifetimes is correctly worded without hard dates.
