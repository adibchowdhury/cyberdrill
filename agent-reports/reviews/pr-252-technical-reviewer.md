[technical-reviewer] verdict: PASS
commit: 065e0582006f7bf04b27aa81f9b45a0a201d1f5e

- running-startup-config: change lands in running config (RAM) immediately and is lost on reload until `copy running-config startup-config` saves it to NVRAM, correct for Cisco IOS-style devices. Backup copy to a server is sensible. NetworkMap with tables, looping; registered and embedded; check files untouched.
