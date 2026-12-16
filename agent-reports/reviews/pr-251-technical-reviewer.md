[technical-reviewer] verdict: PASS
commit: 6703e1a2065117cb12a376f44b8d0d3c4396c0d7

- https-tls: TCP to port 443, then TLS handshake with certificate, browser checks name/signer/expiry, then encrypted HTTP and 200 OK. Correct order. www.example.com used.
- Non-blocking note: the Trusted CA is drawn linked to the web server, which could suggest the browser contacts the CA during the connection. It does not; the browser checks the signature against its local trust store. The 'signed the certificate' label keeps it acceptable; consider clarifying later.
- Check files untouched.
