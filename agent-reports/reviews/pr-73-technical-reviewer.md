[technical-reviewer] verdict: PASS
commit: f3b3390b52293b7a62b8db673c54bf3f68564837

Linux module 4, Navigating the Filesystem (`04-navigating-the-filesystem.md`).
- Curriculum fit: five lessons, numbers and titles match `linux-administration.json` module 4. No diagrams referenced, so nothing to check in the registry.
- Structure: every lesson has intro, Key ideas, In practice, Common mistakes and Key terms.
- Accuracy: FHS directory roles, merged /usr symlinks (/bin, /sbin, /lib), ls/cd/pwd/tree options, find tests and -xtype l, locate/updatedb (plocate/mlocate), inode and hard/symbolic link behaviour, ln argument order are all correct (hier(7), find(1), ln(1), FHS 3.0).
- "Unsure about": the web root note (Debian/Ubuntu default /var/www/html, varies elsewhere) and the locate package names are both stated correctly.
