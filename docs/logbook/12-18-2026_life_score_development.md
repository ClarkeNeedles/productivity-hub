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
- we should have a heatmap metric for the daily life score - WAITING
- need to update the register_module.py flow? - WAITING
	- maybe just add a commented out code line to register the calculate function and cal the updateLifeScore if the module is going to be contributing to the life score
	- it could be an option for the module that a user can opt out of