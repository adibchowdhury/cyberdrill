[technical-reviewer] verdict: PASS
commit: 4c3446df1064d9b6cd852310ae899fdc1210c29e

- components/visuals/one-api-three-tools.tsx: correct. Portal, Azure CLI and Azure PowerShell all call Azure Resource Manager, which authenticates and checks RBAC before acting. Registered and embedded in Cloud module 6 lesson 5.
- Nit (not blocking): the diagram is Azure-only while lesson 5 and the module also cover AWS; the title says Azure so it is not misleading.
