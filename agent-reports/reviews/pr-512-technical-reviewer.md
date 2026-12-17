[technical-reviewer] verdict: CHANGES NEEDED
commit: 88c0d83f5031848c0f0e3198b181a11b69b33896

Changed file: lib/path/curricula/cloud-administration.json only (rewrites the project briefs of modules 1, 2, 3, 4, 5 and 8). No renumbering, statuses and tiers unchanged, JSON shape matches the other modules. Checked every task's `lesson` number against the module's lessons and against what those lessons teach.
Changes needed:
1. Module 2 (Map Who Secures What): the tasks lock rg-data (CanNotDelete) and tag it, both mapped to lesson 3 ("What you always secure"). No lesson in module 2 teaches locks or tags; they are taught in module 7 (lessons 3 and 4). Either teach them in module 2 or change the project to checks a learner can do from modules 1-2.
2. Module 3: "Lock the production web group, rg-web" is mapped to lesson 5, which is about securing the first account, not locks (module 7). Also "Make Contoso-Prod the active subscription" is mapped to lesson 1, but `az account set` is taught in lesson 4.
3. Module 4: "Tag each resource group with its data residency" (lesson 4) needs tagging, which is only taught in module 7.
4. Module 5: "List the virtual machines in rg-web" is mapped to lesson 3 (SSH and RDP), but the VM listing is in lesson 1 or lesson 5. "Write the connection guide" (lesson 3) is fine.
5. Module 8 tags rg-web (lesson 3, "Free tiers and trials"); tagging comes from module 7, so cite that or move the task to a lesson that covers it.
The briefs themselves are realistic tickets, and module 1's status "available" is untouched. Once every task points at a lesson that teaches it (or at an earlier module, noted in the brief), this is fine.
