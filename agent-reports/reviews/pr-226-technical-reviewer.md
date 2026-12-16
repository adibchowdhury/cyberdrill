[technical-reviewer] verdict: PASS
commit: d1b21a42e93b9a91dda794b309f316cd7cd3a0f1

- Previous finding fixed: components/visuals/locks-and-tags.tsx now puts the owner tag on a VM in each group, the cost flows read 'Usage of tagged VMs', and the description says a tag on the group alone is not inherited by default. This matches the lesson (line 98) and Azure behaviour (Microsoft Learn: tags are not inherited unless Azure Policy or Cost Management tag inheritance is used). The lock half (delete allowed on the test group, refused on the CanNotDelete group) is still correct.
