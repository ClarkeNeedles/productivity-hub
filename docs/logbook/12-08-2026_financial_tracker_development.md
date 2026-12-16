- the structure for a recurring_entries in the database - DONE
    - once a recurring rule is made, it backfills any due transactions that were made in the past
    - it should always check on start if a transaction is due
    - editing a single transaction in the log only edits that individual entry
    - editing the recurring rule itself edits all entries in the future
- implementing the new recurring_entries in db - DONE
    1. delete all current entries data in db - DONE
    2. import csv into the new JSONB structure - DONE
    3. update Zustand store and date helper - DONE
        - completed the recurring schedule store actions and occurrence materialization
    4. update logic for reccuring entries in metric - DONE
    5. trigger automatic materialization on module load - DONE
- updated to v0.11.1
- add recurringEntryId generation, log display, and a dry-run JSONB linker script - DONE
- review and apply the recurring entry link migration for the user's JSONB data - DONE
- added the recurring entry edit to the settings page - DONE
- updated to v0.11.2
- update the recurring entry in settings to allow for deletion - DONE
- updated to v0.11.3
- update the budget and recurring entry edit to act the same as the habit tracker - DONE
- updated to v0.11.4
- add a sort of like navigation or tab based feature for the settings page rather than having to scroll down to each section - WAITING
- update financial tracker to be mobile friendly - WAITING
- create the projected-net display as its own metric - WAITING