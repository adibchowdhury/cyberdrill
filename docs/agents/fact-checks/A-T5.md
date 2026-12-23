# Fact check: Cloud Administration module 5 (Networking and Command-Line Essentials for the Cloud)

Date: 2026-12-23. Checked by cloud-sim with each page open.

## Pages opened

- Lesson 1 (addresses, CIDR, ports, security groups): Microsoft Learn, Azure Virtual Network FAQ (five addresses reserved per subnet; smallest IPv4 subnet is /29); AWS VPC user guide, Subnet sizing (five addresses reserved; subnet size between /28 and /16); AWS CLI reference, `ec2 authorize-security-group-ingress` (`--cidr`, `/32` for one address); Azure CLI reference, `az vm show` (`--show-details`).
- Lesson 2 (DNS): Microsoft Learn, `az network dns record-set a` (`add-record --ipv4-address --record-set-name`); Microsoft Learn, Azure DNS alias records; AWS Route 53 developer guide, Choosing between alias and non-alias records (alias works at the zone apex, CNAME does not); Microsoft Learn, `Resolve-DnsName` (`-Type A`).
- Lesson 3 (SSH, RDP): Microsoft Learn, Azure Bastion overview (RDP and SSH over TLS from the portal to private addresses); AWS Systems Manager user guide, Session Manager (no inbound ports needed); Microsoft Learn, detailed SSH key steps for Linux VMs (RSA and ED25519 keys supported); Amazon EC2 user guide, connection prerequisites (default user names: `ec2-user` for Amazon Linux, `ubuntu` for Ubuntu); Microsoft Learn, `mstsc` (`/v:<server>`); Microsoft Learn, `Test-NetConnection` (`TcpTestSucceeded`).
- Lesson 4 (Linux and PowerShell): man7 `ss(8)` (`-l` listening); Microsoft Learn, `Get-NetTCPConnection` (`-State Listen`); Microsoft Learn, `Get-EventLog`.
- Lesson 5 (JSON, YAML, JMESPath): Microsoft Learn, How to query Azure CLI output using JMESPath; Microsoft Learn, What is Bicep.

## Corrections

- Lesson 4, "PowerShell for the same jobs" and "In practice": `Get-EventLog -LogName System -Newest 20` is documented by Microsoft as using a deprecated Win32 API, and the page says to use `Get-WinEvent` instead. The example is now `Get-WinEvent -LogName System -MaxEvents 20`, the teaching sentence names `Get-WinEvent`, and a note explains the older cmdlet.

- Lesson 5, "Where you meet them": "the template language Azure recommends" became "Azure's own template language", because the page says native, not recommended.

## Confirmed

- Azure and AWS each reserve five addresses per subnet; Azure's smallest IPv4 subnet is /29; AWS's is /28.
- `az network dns record-set a add-record` options, `aws ec2 authorize-security-group-ingress --cidr` with `/32` for a single address, `Resolve-DnsName -Type A`, `mstsc /v:`, `Test-NetConnection -Port` with `TcpTestSucceeded`, `Get-NetTCPConnection -State Listen`.
- A CNAME is not allowed at the zone apex, and Route 53 alias records (and Azure DNS alias records) cover that case.
- Azure Bastion gives RDP and SSH from the portal to VMs by private address; Session Manager needs no inbound ports.
- `ssh-keygen -t ed25519` keys are supported on Azure Linux VMs; default AWS user names `ec2-user` and `ubuntu`.
- `--query` takes JMESPath in the Azure CLI; Bicep is Azure's native infrastructure-as-code language.

## Could not confirm in official documentation

- That `az vm show --show-details` returns the `privateIps` and `publicIps` fields used in the example: the CLI page describes `--show-details` ("public IP address, FQDN and power states") but does not list field names.
- Standard Linux and DNS facts without a single official page opened: RFC 1918 and RFC 5737 address ranges, `chmod 600` for private keys, `/var/log/auth.log` versus `/var/log/secure`, the YAML 1.1 reading of unquoted `no` and `on`, and "port 22 and 3389 are the most attacked ports".
- That Bicep is "recommended": the lesson now calls it Azure's own template language, as the page does.
