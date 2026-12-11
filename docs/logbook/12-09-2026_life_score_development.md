- given that the module provides the calculation for the life score and the life score module will store all the life scores per module, what happens for a module like the habit tracker where the user is able to actively check off a habit that happened 2 days ago? How should we update that life score entry for that given day?
	- we would need to update the habit tracker life score for that day
	- update the total life score for that day, week, month and averages and potentially new totals
	- I think to combat this specific situation, we should just calculate all the averages and life scores dynamically based upon what is stored in the database
- I think the best approach would triggering the life score calculation from within the module itself. This way you can control whenever you want the life score to be recalculated when any specific change in the module changes whether that be setting an old habit complete or whatever.
- We have the mechanism for registering the calculate function related to the module itself, but how could we somehow get the module itself to invoke that calculate function for the life score module to recalculate and update? I suppose that maybe we could have a function for the life score module that would call all of the calculateLifeScore functions for all modules and then update the database based on that. So what if we could call this function and the function would accept a module id parameter so that it could update a specific life score if it wants to. 
- Though this still assumed that the calculation will only happen for the data on the given day, but we could have another optional parameter that allows for a specific day as well and it would update the corresponding life score for that given module on this specific day
- currently the issue would be that we cannot use the store inside the calculateLifeScore function and thus would have to pass it in
	- but that means if we are calling a function from life-score-store to update the life score for that given module and we are calling the calculateLifeScore in the life-score-store that will need to be passing in the appropriate modules store, we get a circular dependency issue
- the fix is to create a life score registry where we can register the calculators the life score updater
- stick the new life-score-registry under the providers folder
- using the life-score-registry.tsx file
	- import in all of the stores and register the calculation
	- import in the life score module and register the update function
- lets say for the habit tracker store, where exactly should I register it? Which functions should I be calling the update?
- for creating the life score module
	- I dont need the card properties at all, it is wasteful
	- I dont want an ID because then it forces me to register the id in the metrics config even though this module will have no card
- I think that we make the module card an optional field
- we should seperate the module ids into user, system, and all
- I was trying to make the life score as a module, but now that I am thinking about it, it should not be the same as a module page
	- it should not have the back button
	- I can build out the life score module as its own thing on the dashboard page itself
		- it would utilize the life score store
		- would it still require a module id though?
- we will build out the life score as its own seperate page, mimicking the structure of a module
	- it will still have a store
	- it will still have a module page like page
	- it will have an ID defined at the top of the store file for the database entry
- as for storing the data for the life score store
	- we should have a new row per module
	- each module should have
		- the weight contributing to the score (store as a number from 0-100 in database, convert in ui)
			- the weight will effect every single entry at the time of change since it is all done dynamically
		- a list of life scores dated by the day of the score
- we need to add an isActive flag to the life score JSONB in order to trigger a rebalancing if an old metric with old data and an old weight is re-added - DONE
- fully created the store for the life score and the life-score-registry bridge between the life score store and all the other module stores - DONE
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