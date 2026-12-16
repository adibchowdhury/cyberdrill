[technical-reviewer] verdict: PASS
commit: d7e1c8d86b4bb3c9949b7eb4a4fe74a6b45a9abe

- 51-centralised-authentication.md: titles, order and sections match the JSON. LDAP ports 389/636, StartTLS, ldapsearch flags, sssd.conf 600 root, authselect and pam-auth-update, realmd packages for RHEL and Debian families, realm permit/deny, 5-minute Kerberos skew, sss_cache and sssctl are correct (Red Hat and Ubuntu docs, sssd.conf man page).
- Minor, not blocking: lesson 3 lists krb5 and simple as values for id_provider; they are valid for auth_provider and access_provider, while id_provider takes ldap, ipa, ad or proxy. Worth tightening on a later edit.
