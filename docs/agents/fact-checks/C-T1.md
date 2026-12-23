# C-T1 fact check: Cybersecurity module 1, What Cybersecurity Is

Date: 2026-12-23. Checked by cyber-sim.

## Pages opened
- Lesson 1 and 2: NIST CSRC glossary, "confidentiality" (csrc.nist.gov/glossary/term/confidentiality); Microsoft Learn, Get-FileHash (learn.microsoft.com/en-us/powershell/module/microsoft.powershell.utility/get-filehash); GNU coreutils manual, sha2 utilities; `sha256sum --help` and a test run on a Linux host.
- Lesson 3: NIST CSRC glossary, "risk" and "risk response".
- Lesson 5: CompTIA Security+ page (comptia.org/certifications/security).
- Lesson 4: no tool or product claims; the layer and control-type lists are general practice.

## Confirmed
- Get-FileHash: default and chosen algorithm SHA256, `-Algorithm` option, positional path, relative path works.
- sha256sum prints a hexadecimal digest followed by the file name (seen by running it).
- Risk is a function of impact and likelihood (NIST glossary).
- Confidentiality definition matches NIST.
- Security+ is a current CompTIA certification for security analysts and engineers; the lesson tells readers to check the current objectives.

## Corrections
- Lesson 3 said there are four risk responses (mitigate, accept, transfer, avoid). NIST lists five: accept, avoid, mitigate, share, transfer. The text now names "share" and notes many courses fold it into transfer.

## Could not confirm
- NIST integrity and availability definitions were not on the glossary page opened; the lesson's wording is plain-language and not quoted.
- That CySA+ is the later analyst step: the CompTIA page opened did not mention CySA+.
- Whether Security+ is "entry-level": the page did not say so.
