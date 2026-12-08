- the structure for a recurring_entries in the database - IN PROGRESS
    - once a recurring rule is made, it backfills any due transactions that were made in the past
    - it should always check on start if a transaction is due
    - editing a single transaction in the log only edits that individual entry
    - editing the recurring rule itself edits all entries in the future
- implementing the new recurring_entries in db - IN PROGRESS
    1. delete all current entries data in db - DONE
    2. import csv into the new JSONB structure - DONE
    3. update Zustand store and date helper - IN PROGRESS
        - updated the helpers and types, need to update the store function
    4. update logic for reccuring entries in metric
    5. trigger automatic materialization on module load
- update financial tracker to be mobile friendly - WAITING
- create the projected-net display as its own metric - WAITING