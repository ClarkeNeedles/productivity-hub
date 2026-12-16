- update financial tracker to be mobile friendly - DONE
- need to update the budget metric to utilize the new recurring entries structure - DONE
- create a cash flow an expenses metric - IN PROGRESS
	- it would have a single period selector
		- you have a custom selector where you can see the breakdown for a give period of time
		- it should default to the period of your pay period as registered in the recurring_entries
			- if none exists, just default to the next 2 weeks
		- the period selector applies to both the cash flow and expenses metrics
	- it shows your net income for a given period (revenues - expenses)
	- it shows your expenses for a given period split up into categories determined from the financial log
	- how the net income is shown for a given period that has not happened yet
		- we take all of the recurring expenses + revenues and determine their daily amount
			- use these values to project what the net income would be for the period that has not happened yet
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