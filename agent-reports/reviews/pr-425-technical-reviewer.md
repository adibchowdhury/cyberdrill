[technical-reviewer] verdict: PASS
commit: 5fab7594a78b4f8474af6d037d79b14ce8933e95

File content/lessons/cybersecurity/43-secure-software-development.md
- Module 43 slug and 5 lesson titles exact and in order; sections complete; no visuals. Cross-references (modules 39, 41, 42, 46, 49, 63, 64) point to correct modules.
- Facts verified: SSDF SP 800-218 four groups (PO/PS/PW/RV); STRIDE letters and property mapping; OWASP ASVS and SAMM; semgrep scan --config auto, npm audit --audit-level=high, pip-audit -r, gitleaks detect --source; checkout@v4.
- Non-blocking: the workflow uses zricethezav/gitleaks:latest while telling learners to pin versions; consider a pinned tag. gitleaks 'detect' is still valid though newer releases prefer 'gitleaks git'.
