[technical-reviewer] verdict: PASS
commit: b80d507961c2765de29685e246fb747d074cc641

- Linux module 32 Web Servers: file name 32-web-servers.md, five lessons with exact JSON titles and order, all five sections in each.
- Checked against nginx and Apache docs and distro conventions: package and service names (apache2 vs httpd), config paths, sites-available/enabled, a2ensite, default docroots (/var/www/html; /usr/share/nginx/html on RHEL nginx), nginx -t / apachectl configtest, default_server behaviour, duplicate server_name warning, ufw 'Nginx Full', firewall-cmd, SELinux httpd_sys_content_t with semanage/restorecon, Let's Encrypt 90-day certificates and HTTP-01 needing public DNS and port 80, certbot renew --dry-run, openssl req -x509 -addext, combined log format (status is field 9, path field 7), logrotate .gz files, .test reserved by RFC 6761. All correct.
- Nit, no change required: in Lesson 2 the RHEL bullet says 'and the label set' but the label command is the next bullet.
