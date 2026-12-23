# Fact check: Cloud Administration module 6 (The Portal, the CLI and PowerShell)

Date: 2026-12-23. Checked by cloud-writer with each page open.

## Pages opened

- Lesson 1 (portal and console): Microsoft Learn, Manage resources in the Azure portal (open by service or resource group); AWS CloudShell getting-started guide (root user should not be used for everyday tasks; Region selection).
- Lesson 2 (Azure CLI): Microsoft Learn, Sign in with Azure CLI (`az login`, `--use-device-code`, subscription selector from 2.61.0, MFA required from September 2025, `az account set`); Microsoft Learn, Azure CLI configuration (`az config set defaults.*`, config file in `$HOME/.azure`); Azure CLI reference pages for `az vm` and `az afd` (these show `az configure --defaults group=<name>`); output formats json, jsonc, none, table, tsv, yaml, yamlc.
- Lesson 3 (Azure PowerShell): Microsoft Learn, How to install Azure PowerShell (PowerShell 7 or higher recommended; Az preinstalled in Cloud Shell); Microsoft Learn, Export-Csv (`-NoTypeInformation` default since PowerShell 6; do not format before export; `-WhatIf` and `-Confirm`).
- Lesson 4 (AWS CLI): AWS CLI reference, `sts get-caller-identity` (fields, no permission needed); AWS CLI reference, `resourcegroupstaggingapi get-resources` (tagged or previously tagged only, one Region); AWS CLI version 1 guide, environment variables (`AWS_DEFAULT_REGION`, `AWS_PROFILE`, precedence); AWS CLI output formats from the reference pages.
- Lesson 5 (Cloud Shell): Microsoft Learn, What is Azure Cloud Shell (20 minute timeout, 5 GB file share, host free, storage charged, shell.azure.com); AWS CloudShell getting-started guide (Region-specific persistent storage, Bash, PowerShell or zsh, sessions stop after inactivity).

## Corrections

- Lesson 1: the root user "cannot be restricted" is not what the AWS page says; it says the root user has complete access and should not be used for everyday tasks. Reworded.
- Lesson 2: sign-in text now says the subscription prompt appears from version 2.61 and that Microsoft requires multifactor authentication for user sign-ins since September 2025.
- Lesson 3: "PowerShell 7.2 or later" changed to the page's wording (a supported version of PowerShell 7 or later). `-NoTypeInformation` text now says the `#TYPE` line is a Windows PowerShell 5.1 default and omitted from PowerShell 6.
- Lesson 4: the Region environment variable `AWS_REGION` was not on the page; changed to `AWS_DEFAULT_REGION`. `get-caller-identity` needs no permission, added. The tagging API note now says per Region and names Resource Explorer `tag:none` for untagged resources. Access key described as an ID and a secret.
- Lesson 5: Cloud Shell storage is a 5 GB file share, with host free and storage charged.

## Confirmed

- `az login --use-device-code` when no browser can be opened; `az account show` and `az account set`.
- `az configure --defaults group=... location=...` appears on the CLI reference pages; defaults are stored in `$HOME/.azure/config`.
- Cloud Shell times out after 20 minutes of inactivity; AWS CloudShell storage is per Region.
- `Export-Csv` after `Format-Table` produces formatting objects, not data.
- `aws sts get-caller-identity` returns UserId, Account and Arn.

## Could not confirm in official documentation

- `Install-Module -Name Az -Repository PSGallery`: the install page opened does not show the command.
- `aws configure`, `aws configure sso` and `aws sso login --profile`; the description of IAM Identity Center and short-lived credentials.
- `aws configure get region`.
- The Azure portal "Export to CSV" button on All resources, the Directories + subscriptions filter, and the Activity log and Access control (IAM) pages.
- AWS Resource Explorer as a cross-Region search tool (named only on the tagging API page).
- AWS CloudShell "small amount of persistent storage": the amount is on a page not opened.
- `Get-Help`, `Get-Command -Module Az.Compute`, the `Get-Az*` cmdlet names and `Update-Module -Name Az` were not read on a page.
