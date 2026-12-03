"""
This is a script for creating the skeleton for a new module
for the frontend.

This script relies heavily on the current structure of the
config files and thus may break if those file changes.

This script also generates the module and store based on templates:
    scripts/module.tsx.template
    scripts/store.ts.template

The steps required for registering a new module are:
    1. register the module id in frontend/configs/modules-config.ts
    2. register the module id in frontend/configs/metrics-config.ts
    3. register the module id in frontend/configs/add-module-config.ts
    4. create the module file in frontend/components/modules/
    5. create the store file in frontend/stores/
    6. add the store in frontend/providers/module-stores-provider.tsx"
"""

from pathlib import Path
from string import Template


REPO_ROOT = Path(__file__).resolve().parent.parent
MODULES_PATH = REPO_ROOT / "frontend" / "components" / "modules"
STORES_PATH = REPO_ROOT / "frontend" / "stores"
MODULES_CONFIG_PATH = REPO_ROOT / "frontend" / "configs" / "modules-config.ts"
METRICS_CONFIG_PATH = REPO_ROOT / "frontend" / "configs" / "metrics-config.ts"
ADD_MODULES_CONFIG_PATH = REPO_ROOT / "frontend" / "configs" / "add-module-config.ts"
STORE_PROVIDER_CONFIG_PATH = REPO_ROOT / "frontend" / "providers" / "module-stores-provider.tsx"
MODULE_TEMPLATE = REPO_ROOT / "scripts" / "module.tsx.template"
STORE_TEMPLATE = REPO_ROOT / "scripts" / "store.ts.template"


def _update_config(
    path: Path,
    const_name: str,
    replacements: list[tuple[str, str]],
) -> None:
    try:
        config_content = path.read_text(encoding="utf-8")
    except FileNotFoundError:
        print(f"Config file {path} is missing. Skipping.")
        return
    
    if const_name in config_content:
        print(f"{const_name} already exists in {path}. Skipping.")
        return

    try:
        for anchor, replacement in replacements:
            if anchor not in config_content:
                raise ValueError(f"Could not find anchor {anchor!r} in {path}.")
            config_content = config_content.replace(anchor, replacement, 1)

        path.write_text(config_content, encoding="utf-8")
        print(f"Successfully updated {path}\n")
    except Exception as e:
        print(f"Ran into exception: {e} while trying to update {path}. Skipping.")


def _update_modules_config(const_name: str, kebab_name: str) -> None:
    _update_config(
        path=MODULES_CONFIG_PATH,
        const_name=const_name,
        replacements=[
            (
                "\nexport const MODULE_IDS = [",
                (
                    f"export const {const_name}_MODULE_ID = \"{kebab_name}\" as const;\n"
                    "\nexport const MODULE_IDS = ["
                ),
            ),
            (
                "] as const;",
                f"  {const_name}_MODULE_ID,\n] as const;",
            ),
        ],
    )


def _update_metrics_config(const_name: str) -> None:
    _update_config(
        path=METRICS_CONFIG_PATH,
        const_name=const_name,
        replacements=[
            (
                "  type ModuleId,",
                f"  {const_name}_MODULE_ID,\n  type ModuleId,",
            ),
            (
                "} satisfies Record<ModuleId, readonly ModuleMetricDefinition<MetricId>[]>;",
                (
                    f"  [{const_name}_MODULE_ID]: [],\n"
                    "} satisfies Record<ModuleId, readonly ModuleMetricDefinition<MetricId>[]>;"
                ),
            ),
            (
                "} satisfies Record<ModuleId, MetricId[]>;",
                (
                    f"  [{const_name}_MODULE_ID]: [],\n"
                    "} satisfies Record<ModuleId, MetricId[]>;"
                ),
            ),
        ],
    )


def _update_add_module_config(const_name: str, camel_case_name: str, kebab_name: str) -> None:
    _update_config(
        path=ADD_MODULES_CONFIG_PATH,
        const_name=const_name,
        replacements=[
            (
                "import type { ModuleDefinition } from \"@/types/module-definition\";",
                (
                    f"import {{ {camel_case_name}Module }} from "
                    f"\"@/components/modules/{kebab_name}-module\";\n"
                    "import type { ModuleDefinition } from \"@/types/module-definition\";"
                ),
            ),
            (
                "  type ModuleId,",
                f"  {const_name}_MODULE_ID,\n  type ModuleId,",
            ),
            (
                "} satisfies Record<ModuleId, ModuleDefinition>;",
                (
                    f"  [{const_name}_MODULE_ID]: {camel_case_name}Module,\n"
                    "} satisfies Record<ModuleId, ModuleDefinition>;"
                ),
            ),
        ],
    )


def _update_store_provider(pascal_case_name: str, kebab_name: str, camel_case_name: str) -> None:
    _update_config(
        path=STORE_PROVIDER_CONFIG_PATH,
        const_name=pascal_case_name,
        replacements=[
            (
                "\ninterface ModuleStores {",
                f"import {{ create{pascal_case_name}Store, type {pascal_case_name}Store }} "
                f"from \"@/stores/{kebab_name}-store\";\n\ninterface ModuleStores {{"
            ),
            (
                "} // ModuleStores",
                f"  {camel_case_name}Store: ReturnType<typeof create{pascal_case_name}Store>;\n}} // ModuleStores"
            ),
            (
                "    }; // Instantiate",
                (
                    f"      {camel_case_name}Store: create{pascal_case_name}Store({{ userId }}),\n    }}; // Instantiate"
                ),
            ),
            (
                "    } // Hydrate",
                (
                    f"      storesRef.current.{camel_case_name}Store.getState().fetch{pascal_case_name}Items();\n    }} // Hydrate"
                ),
            ),
            (
                "\n// End of file",
                (
                    f"\nexport const use{pascal_case_name}Store = <T,>(selector: (store: {pascal_case_name}Store) => T): T => {{\n"
                    f"  const context = useContext(ModuleStoresContext);\n"
                    f"  if (!context) throw new Error(\"use{pascal_case_name}Store must be used within ModuleStoresProvider\");\n\n"
                    f"  return useStore(context.{camel_case_name}Store, selector);\n"
                    f"}};\n\n// End of file"
                ),
            ),
        ],
    )


def _create_file_from_template(file_parent: Path, file_name: str, template_file: Path, template_values: dict[str, str]):
    file_path = file_parent / file_name
    
    if file_path.exists():
        answer = input(f"{file_name} already exists, overwrite? (y/N): ").strip().lower()
        if answer != "y":
            print(f"Skipping creation of {file_name}")
            return
        
    # Create the template text
    try:
        template_text = template_file.read_text(encoding="utf-8")
    except FileNotFoundError:
        print(f"Template file {template_file} is missing. Skipping.")
        return
    
    template = Template(template_text)

    # Write the new file with the filled out template
    try:
        result = template.substitute(template_values)
        file_path.write_text(result, encoding="utf-8")

        print(f"Successfully created {file_path}")
    except Exception as e:
        print(f"Ran into exception: {e} while trying to create {file_path} Skipping.")


def _create_module_file(const_name: str, pascal_case_name: str, camel_case_name: str, 
                       title_name: str, module_file_name: str) -> None:
    # Fill out the template values
    values = {
        "const_name": const_name,
        "pascal_case_name": pascal_case_name,
        "camel_case_name": camel_case_name,
        "title_name": title_name,
        "show_options": "",
        "show_title": "",
        "max_metrics": "",
    }

    default = input("Default Setup? (y/N): ").strip().lower()
    if default == "y":
        values["show_options"] = "true"
        values["show_title"] = "true"
        values["max_metrics"] = "2"
    else:
        answer = input("Show module card options? (y/N): ").strip().lower()
        values["show_options"] = "true" if answer == "y" else "false"

        answer = input("Show module card title? (y/N): ").strip().lower()
        values["show_title"] = "true" if answer == "y"  else "false"

        answer = input("Max metrics shown on module card? [Press enter for default (2)]: ").strip().lower()
        values["max_metrics"] = "2" if answer == ""  else answer

    _create_file_from_template(file_parent=MODULES_PATH, file_name=module_file_name, 
                               template_file=MODULE_TEMPLATE, template_values=values)


def _create_store_file(pascal_case_name: str, title_name: str, store_file_name: str) -> None:
    # Fill out the template values
    values = {
        "pascal_case_name": pascal_case_name,
        "title_name": title_name,
    }

    _create_file_from_template(file_parent=STORES_PATH, file_name=store_file_name, 
                               template_file=STORE_TEMPLATE, template_values=values)


def main():
    # Get the full module name as ["word1", "word2", etc..]
    module_name = input("Enter the module name as seperate words (e.g., Financial Tracker): ").lower().split()

    # Generate naming formats from module_name (e.g. Financial Tracker)
    kebab_name = "-".join(module_name) # "financial-tracker"
    module_file_name = kebab_name + "-module.tsx" # "financial-tracker-module.tsx"
    store_file_name = kebab_name + "-store.ts" # "financial-tracker-store.ts"
    const_name = "_".join(word.upper() for word in module_name) # "FINANCIAL_TRACKER"
    pascal_case_name = "".join(word.capitalize() for word in module_name) # "FinancialTracker"
    camel_case_name = pascal_case_name[0].lower() + pascal_case_name[1:] # "financialTracker"
    title_name = " ".join(word.capitalize() for word in module_name) # "Financial Tracker"

    _create_module_file(const_name=const_name, pascal_case_name=pascal_case_name, 
            camel_case_name=camel_case_name, title_name=title_name, module_file_name=module_file_name)
    _update_modules_config(const_name=const_name, kebab_name=kebab_name)
    _update_metrics_config(const_name=const_name)
    _update_add_module_config(const_name=const_name, camel_case_name=camel_case_name, 
        kebab_name=kebab_name)

    stateful = input("\nRegister the module as a stateful module? (Will it store user data in database?) (y/N): ").strip().lower()
    if stateful == "y":
        _create_store_file(pascal_case_name=pascal_case_name, title_name=title_name, store_file_name=store_file_name)
        _update_store_provider(pascal_case_name=pascal_case_name, kebab_name=kebab_name, camel_case_name=camel_case_name)

    print("\nYour next steps are to:\n" \
        f"  1. Start writing the code for {pascal_case_name}Page and {pascal_case_name}SettingsPage " \
        f"in frontend/components/modules/{module_file_name}\n"
        f"  2. Start writing the code for the create{pascal_case_name}Store in frontend/stores/{store_file_name}\n")

if __name__ == "__main__":
    SystemExit(main())
