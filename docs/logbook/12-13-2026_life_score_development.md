- update financial tracker to be mobile friendly - DONE
- updated to v0.11.5
- add a sort of like navigation or tab based feature for the settings page rather than having to scroll down to each section - WAITING
	- not needed this instant, can be done in the future
- create the projected-net display as its own metric - WAITING
- create the current time period split accross categories as a pie chart - WAITING
- Trigger syncActiveModuleWeights When Active Modules Change - WAITING
	- Wherever your dashboard or ModuleStoresProvider reads activeModuleIds from useModulesStore, run a useEffect after fetchLifeScoreData() completes so adding or removing a module automatically rebalances weights:
```tsx
const activeModuleIds = useModulesStore(useShallow((state) => state.activeModuleIds));
const syncActiveModuleWeights = useLifeScoreStore((state) => state.syncActiveModuleWeights);

useEffect(() => {
  void syncActiveModuleWeights(activeModuleIds);
}, [activeModuleIds, syncActiveModuleWeights]);
```
- need to update the register_module.py flow? - WAITING
	- maybe just add a commented out code line to register the calculate function and cal the updateLifeScore if the module is going to be contributing to the life score
	- it could be an option for the module that a user can opt out of