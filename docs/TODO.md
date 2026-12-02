These are mainly things that should be done in the future but are not functionaly required right now.

- TODO
    - start working on the life score module - WAITING
        - design ideas are in a logbook entry
        - this is essentially our dashboard module
    - create a python script that enables a developer to easily create a new module and wire everything up so they can start developing right away - WAITING
    - after adding module, it gets stuck on add module page before returning to /modules - WAITING
    - overall loading is slow and there are visible transitions - WAITING
        - need to pre load all the module cards as well as metrics before hand
        - the module pages themselves are loading just fine
    - Create individual streak tracker section for each habit as part of the habit tracker module - WAITING
        - allows user to select a habit and see what their streak is
        - maybe introduce a metric on the card that shows the current longest streak?
    - I have two heatmaps (1 for streak tracker, 1 for habit tracker), could consolodate this into a single component that each metric extends - WAITING
    - currently the metrics are not stored in the database and are only local - WAITING
        - if we ever allow the user to customize the metrics, they should be stored in a metrics row in user_modules table