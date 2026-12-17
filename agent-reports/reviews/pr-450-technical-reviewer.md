[technical-reviewer] verdict: PASS
commit: 2541b947b41c628cdd180928d7dda95cb61af7c5

File: content/lessons/cloud-administration/50-patching-and-update-management.md
- Module 50 file name, title and all five lesson titles/order match cloud-administration.json. All sections present. No visuals. Cross-refs (module 49, 40) are correct.
- Commands checked against Azure CLI and AWS CLI references: az vm assess-patches / install-patches (--maximum-duration, --reboot-setting, --classifications-to-include-win), az maintenance configuration create (InGuestPatch, InGuestPatchMode="User", recur-every "Week Saturday"; 2027-01-09 is a Saturday), aws ssm create-maintenance-window (cutoff < duration), AWS-RunPatchBaseline Operation=Scan, create-patch-baseline approval-rules shorthand with CriticalUpdates/SecurityUpdates and ApproveAfterDays, describe-patch-group-state, list-compliance-summaries, Resource Graph patchassessmentresources table, az snapshot create, aws ec2 create-image --no-reboot. All correct.
- Conceptual claims (Update Manager with Azure Arc, SSM Agent plus instance profile, shared responsibility for IaaS vs PaaS, Linux updates hard to roll back) are accurate. Confidence high.
