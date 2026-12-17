[technical-reviewer] verdict: PASS
commit: 4c28682bfa4e64a5e1a8682572210d6e72693186

Re-review of module 49 (Endpoint Protection) after my earlier CHANGES NEEDED. The only change since commit 714ee33 is the passive-mode wording in Lesson 1 Key ideas, the AMRunningMode note, Common mistakes and the Key terms entry. I read the diff and the lesson text.
- Passive mode now reads correctly: passive on a client onboarded to Defender for Endpoint, off (disabled) on a non-onboarded client, and on Windows Server not automatic (set with ForceDefenderPassiveMode). AMRunningMode values Normal, Passive, EDR Block Mode and SxS Passive Mode are right.
- Everything else was checked in my earlier review and is unchanged.
Source: Microsoft Learn, Microsoft Defender Antivirus compatibility with other security products. From my own knowledge; I could not open the docs from this session.
