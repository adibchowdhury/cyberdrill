[technical-reviewer] verdict: CHANGES NEEDED
commit: 83bc7dbab6741b81260d0ac5bee24d8c0156d8ba

Changed file: lib/path/curricula/cloud-administration.json only; compared with origin/main it touches only the project briefs of modules 1, 2, 3, 4, 5 and 8 (statuses, slugs, titles, ticket ids and lessons unchanged). Module 1 is good: both tasks map to lessons that teach them.
Still needs changes (my earlier points 1 to 5 are only partly fixed):
1. The new notes say '(lock skill from module 7)' and '(tag skill from module 7)', but module 7 comes after modules 2, 3, 4 and 8, so a learner working in order has not met az lock create or az tag update yet. Either tell the learner in the brief where to learn it (module 7 lesson 4 for locks, lesson 3 for tags) and say it is a preview, or put the commands in the requirements, or leave locks and tags out of these projects. 'Skill from module 7' alone is not enough.
2. Module 2: the lock and tag tasks now point at lesson 4 (Responsibility by service model), which teaches neither. Module 3: 'Lock rg-web' still points at lesson 5 (Creating and securing the first account); module 4 'Tag each resource group' points at lesson 4 (Choosing a region); module 8 'Tag rg-web' points at lesson 3 (Free tiers and trials). A task's lesson number should be a lesson that teaches the skill, or the task should name the other module explicitly (see 1).
3. The listing tasks use az group list and az resource list (module 2 task 1 to lesson 1, module 4 task 1 to lesson 1, module 8 task 1 to lesson 1); those commands are first taught in module 7 lesson 1. Same fix as 1.
Fixed since my earlier review: module 3 'Make Contoso-Prod the active subscription' now points at lesson 4, which teaches az account set; module 5 'List the virtual machines' now points at lesson 5, which uses az vm list.
Source: lesson text in content/lessons/cloud-administration/01 to 08; module 7 lessons 1, 3, 4.
