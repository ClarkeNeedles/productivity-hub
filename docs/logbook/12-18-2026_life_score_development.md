- need to add the LIFE_SCORE_MODULE_ID as an id for the database - DONE
- we should reorganize the modules config file to have the user_module_ids and system_module_IDS - DONE
- updated to v0.14.1
- creating all of the data from the data already aggregated for streak and habit modules - DONE
	- created a backfill button component we can use for the streak data porting
- might as well put it in the modules folder and create a page and settings page - DONE
	- make the back button optional for a module page
	- use this ModulePage and ModuleSettingsPage on the dashboard
- updated to v0.14.2
- wire up the life-score-main metric to utilize the ported db data from the streak and habit data first - DONE
- updated to v0.15.0
- need to wire up the life scoring with all of the modules using logic below - DONE
- register the calculate functions with the life-score-registry for each module and call the updateLifeScore when the relevant module data changes - DONE
- updated to v0.15.1
- Trigger syncActiveModuleWeights When Active Modules Change - DONE
	- Wherever your dashboard or ModuleStoresProvider reads activeModuleIds from useModulesStore, run a useEffect after fetchLifeScoreData() completes so adding or removing a module automatically rebalances weights:
```tsx
const activeModuleIds = useModulesStore(useShallow((state) => state.activeModuleIds));
const syncActiveModuleWeights = useLifeScoreStore((state) => state.syncActiveModuleWeights);

useEffect(() => {
  void syncActiveModuleWeights(activeModuleIds);
}, [activeModuleIds, syncActiveModuleWeights]);
```
- updated to V0.15.2
- create a line graph for the life score over a year - DONE
- life score module v1 is now completed
- updated to v0.16.0
- need to update the register_module.py flow? - WAITING
	- maybe just add a commented out code line to register the calculate function and cal the updateLifeScore if the module is going to be contributing to the life score
	- it could be an option for the module that a user can opt out of
- SMART Goal Tracker
	- Progress toward longer-term commitments
	- Completed 2 of 3 practice sets by Wednesday’s checkpoint → 67
- Focus Sessions
	- Time spent on work you planned to do
	- Logged 45 of 60 planned focus minutes → 75
- Study Review Queue
	- Follow-through on material scheduled for review
	- Reviewed 8 of 10 items due today → 80
- To-Do List with priorities
	- Completion of tasks you committed to for the day
	- Finished the 3-point priority task and missed a 1-point task → 75
- Workout Planner	
	- Follow-through on a structured training plan
	- Completed 3 of 4 planned exercises → 75. Rest days have no score.
- Chores & Maintenance
	- Follow-through on occasional responsibilities
	- Completed 2 of 3 chores due today → 67
- Weekly Review
	- Whether you reviewed your progress and planned the next week
	- Completed 3 of 4 review steps on Sunday → 75