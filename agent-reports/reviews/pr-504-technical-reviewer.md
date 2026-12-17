[technical-reviewer] verdict: PASS
commit: 7cb92ecfdc821d431b30f2f994a206dca3ddac61

Read content/lessons/cybersecurity/53-container-and-kubernetes-security.md in full against module 53 in lib/path/curricula/cybersecurity.json (only that lesson file changed; no visuals).
- Curriculum fit: file name 53-container-and-kubernetes-security.md; all five lesson titles match the JSON exactly and in order; all sections present. Cross-references (modules 6, 31, 41, 46, 48) point to the right modules.
- Accuracy checked: containers share the host kernel, namespaces/cgroups; digest pinning; Trivy `image --severity` syntax; Cosign/Sigstore; Pod Security Standards (privileged, baseline, restricted) and the `pod-security.kubernetes.io/enforce=restricted` namespace label; pod spec fields (runAsNonRoot, seccompProfile RuntimeDefault, allowPrivilegeEscalation, readOnlyRootFilesystem, capabilities drop ALL, resource limits) are valid; `automountServiceAccountToken`; secrets are base64 not encrypted, encryption at rest is configurable; default-deny NetworkPolicy manifest is valid and the "plugin must enforce it" caveat is right; `kubectl auth can-i --list --as=system:serviceaccount:<ns>:<sa> -n <ns>` is valid; Falco and MITRE ATT&CK for Containers exist; docker.sock is host-control. Examples use documentation ranges and placeholder names.
- No invented statistics. Teaching level is right for a beginner defender.
Sources: Kubernetes docs (Pod Security Standards, NetworkPolicy, RBAC), Docker docs, MITRE ATT&CK, from my own knowledge; I did not open them live.
