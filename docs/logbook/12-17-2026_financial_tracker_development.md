- create a cash flow and expenses metric - DONE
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
- update to v0.12.0
- create a bar chart metric that shows the cash flow per month with a selectable year dropdown - DONE
- updated to v0.13.0
- create a countdown timer for when the streak increases for the streak tracker metric - DONE
- updated to v0.13.1
- design the dashboard page which acts as the life score module page - DONE
	- just implement it all within the dashboard page for now
	- life score module (how it looks)
		- lives on the dashboard page
		- we will have a single main metric which shows all the life score data
			- it will show the life score for today, this week, this month
				- the life score for the current week/month will always be an average
				- there will be an average all time score marker on the metric for day, week, month
				- there will be a best all time score marker on the metric for day, week, month
			- we will have a list of all the individual modules life scores (day, week, month) 
				- day, week, month should propogate horizontally
				- modules should take up one row each and propogate downwards
		- all the life score metrics will be based on a semi circle gauge visual component
- updated to v0.14.0
- creating all of the data from the data already aggregated for streak and habit modules - IN PROGRESS
	- created a backfill button component we can use for the streak data porting
- need to add the LIFE_SCORE_MODULE_ID as an id for the database - WAITING
- might as well put it in the modules folder and create a page and settings page - WAITING
	- make the back button optional for a module page
- we should reorganize the modules config file to have the user_module_ids and system_module_IDS - WAITING
- need to wire up the life scoring with all of the modules using logic below - WAITING
- Trigger syncActiveModuleWeights When Active Modules Change - WAITING
	- Wherever your dashboard or ModuleStoresProvider reads activeModuleIds from useModulesStore, run a useEffect after fetchLifeScoreData() completes so adding or removing a module automatically rebalances weights:
```tsx
const activeModuleIds = useModulesStore(useShallow((state) => state.activeModuleIds));
const syncActiveModuleWeights = useLifeScoreStore((state) => state.syncActiveModuleWeights);

useEffect(() => {
  void syncActiveModuleWeights(activeModuleIds);
}, [activeModuleIds, syncActiveModuleWeights]);
```
- we should have a heatmap metric for the daily life score - WAITING
- need to update the register_module.py flow? - WAITING
	- maybe just add a commented out code line to register the calculate function and cal the updateLifeScore if the module is going to be contributing to the life score
	- it could be an option for the module that a user can opt out of