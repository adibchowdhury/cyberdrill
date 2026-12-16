[technical-reviewer] verdict: PASS
commit: 66f730514920c7f44e9354b95de5f14392036975

- cloud-administration/27-virtual-networks-and-subnets.md: file name, module title and all 5 lesson titles match the curriculum JSON; every lesson has the required sections; no visuals used.
- Facts checked against Microsoft Learn and AWS docs: 5 reserved addresses per subnet (first four and last), Azure minimum subnet /29, AWS /28, AWS subnets in one AZ vs Azure subnets spanning zones, Azure VNet disallowed ranges, Basic public IP retired and Standard static, VNet/VPC regional, peering refused on overlapping spaces. CLI and PowerShell commands are valid. Module cross-references (5 for CIDR, 28 for security groups) are correct.
