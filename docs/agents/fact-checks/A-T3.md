# Fact check: Cloud Administration module 3 (Cloud Accounts, Tenants and Subscriptions)

Date: 2026-12-23. Checked by cloud-sim with each page open.

## Pages opened

- Lesson 1 (tenant, subscription, root user): Microsoft Learn, Create a new tenant in Microsoft Entra ID (new tenant gets a `*.onmicrosoft.com` domain, creator becomes Global Administrator); AWS IAM user guide, Root user best practices.
- Lesson 2 (management groups): Microsoft Learn, Organize your resources with management groups (six levels of depth, not counting the root or subscription level; one parent each; new subscriptions default to the root management group; the root group is named Tenant root group and its ID is the tenant ID); Microsoft Learn, Elevate access to manage all Azure subscriptions and management groups; Azure CLI reference, `az account management-group` (`create --name --display-name`, `show --expand --recurse`).
- Lesson 3 (AWS Organizations): AWS Organizations user guide, Service control policies (SCPs never grant permissions; they do not affect the management account); AWS CLI reference, `organizations create-account` (email must be unique, asynchronous, `describe-create-account-status`); AWS Billing, Consolidated billing (volume discounts shared); AWS Control Tower, About controls.
- Lesson 4 (several subscriptions): Azure CLI reference, `az account` and `az group` (`--subscription`); no other command needed a page.
- Lesson 5 (securing the first account): AWS IAM user guide, Root user best practices (MFA, no root access keys, group email address, SCP can restrict member-account root); AWS IAM user guide, account alias (unique, sign-in URL format); Microsoft Learn, Security defaults in Microsoft Entra ID; Microsoft Learn, Manage emergency access accounts (two or more, cloud-only, excluded from blocking Conditional Access, phishing-resistant method, alert on every use, validate at least every 90 days); Microsoft Learn, Best practices for Microsoft Entra roles (fewer than five Global Administrators).
- Lesson 6 (quotas): Microsoft Learn, Quotas overview (adjustable and non-adjustable quotas, default per subscription); Microsoft Learn, Increase VM-family vCPU quotas (two tiers: total regional and VM family); Azure CLI reference, `az vm list-usage`; AWS CLI reference, `service-quotas list-service-quotas`; Amazon EC2 instance quotas page (quota "Running On-Demand Standard (A, C, D, H, I, M, R, T, Z) instances").

## Corrections

- Lesson 3, "Helpers for building a multi-account setup": it called Control Tower's rules "guardrails built from SCPs and detection checks". Current AWS documentation calls them controls (preventive, detective, proactive). The text now says controls and mentions the older name. The key term for SCP no longer says "guardrail".
- Lesson 5, "What makes the first identity dangerous": it said normal permission policies cannot restrict the root user. IAM permission policies cannot, but an SCP can restrict the root user of a member account (AWS root user best practices). The sentence now says so.
- Lesson 6, "What a quota is and why it exists": it said quotas grow with "usage and payment history". The Azure quotas page says each subscription has a default value that Microsoft may adjust based on usage patterns; payment history is not mentioned. Reworded.

## Confirmed

- Management group tree up to six levels deep excluding root and subscription level; one parent per group or subscription; new subscriptions land in the root management group by default.
- Global Administrators must elevate access to manage all subscriptions and management groups; Microsoft recommends fewer than five Global Administrators; two or more cloud-only emergency access accounts, excluded from blocking Conditional Access policies, protected by a phishing-resistant method, monitored with alerts, validated at least every 90 days.
- Security defaults require all users to register for MFA, require administrators to use MFA and block legacy authentication; they are meant for tenants without Conditional Access policies.
- An SCP never grants permissions and does not affect the management account; consolidated billing shares volume discounts.
- AWS account alias must be unique and gives the sign-in URL `https://<alias>.signin.aws.amazon.com/console`.
- Azure vCPU quotas have a total regional tier and a VM-family tier; adjustable and non-adjustable quotas exist; EC2 quota name used in the example exists.
- Commands as written: `az account management-group create/subscription add/list/show`, `aws organizations list-accounts/create-account/describe-create-account-status`, `aws iam create-account-alias`, `az vm list-usage --location`, `aws service-quotas list-service-quotas/request-service-quota-increase/list-requested-service-quota-change-history`.

## Could not confirm in official documentation

- The exact row names in `az vm list-usage` output ("Total Regional vCPUs", "Standard DSv5 Family vCPUs"): the CLI page shows the command but not sample output.
- That Azure approves small increases automatically in minutes: the pages describe the portal request flow but give no timing.
- "Account recovery and billing notices go to the registered address" and the shared-mailbox advice: AWS says to use a group email address for root credentials; the details of recovery mail were not read in full.
- The Azure statement that a subscription "trusts exactly one tenant" and an `az account list` row showing `tenantId`: standard behaviour, no single sentence was located on the pages opened.
- Exact Microsoft wording for the "six levels" limit changes over time; the page opened today says six, excluding root and subscription.
