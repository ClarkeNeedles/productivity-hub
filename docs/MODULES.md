- Modules are selectable apps that live within the web page
    - They can be pinned to the main modules section
- Modules consist of what are called metrics
    - Metrics show data pertaining to the module
    - A metric can be shown on:
        - A module page (when the module is open)
        - The module card (the preview of the module)
    
- Creating a new module
    - For an easy way of registering a new module before starting development you can run scripts/register_module.py
        - this is essentially creating the skeleton and wires everything up for the module which makes it quicker to start coding
    - The steps for setting up a module before development: 
        1. register the module id in frontend/configs/module-configs.ts
        2. register the module id in frontend/configs/metrics-config.ts
        3. register the module id in frontend/configs/add-module-config.ts
        4. create the module file in frontend/components/modules/
        5. create the store for the module in frontend/stores/
        6. add the store in frontend/providers/modules-store-provider.tsx
        7. Start writing the code for ModulePage and ModuleSettingsPage in frontend/components/modules/<name>-module.tsx
        8. Start writing the code for the module store in frontend/stores/<name>-store.tsx
    - Step 7 & 8 are done by the user after setup is complete

- Creating a metric
    - For an easy way of registering a new metric before starting development you can run scripts/register_metric.py
        - this is essentially creating the skeleton and wires everything up for the module which makes it quicker to start coding
    - The steps for setting up a metric:
        1. register the metric id in frontend/configs/metrics-config.ts
        2. Create the metric file in frontend/components/metrics/
        3. Start writing the code for the metric component in frontend/components/metrics/<name>-metric.tsx
        4. Utilize the metric whatever ModulePage you want in frontend/components/modules/
        5. Wire up the component in DEFAULT_MODULE_METRICS and AVAILABLE_MODULE_METRICS for the given module in configs/metrics-config.ts
    - Step 3 & 4 are done by the user after setup is complete