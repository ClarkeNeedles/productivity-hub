"""
This is a script for creating the skeleton for a new module
for the frontend.

This script relies heavily on the current structure of the
modules-config.ts and thus may break if that file changes.

This script also generates the module based on a template
located in scripts/module.tsx.template.

The steps required for registering a new module are:
    1. register the module id in frontend/configs/modules-config.ts
    2. register the module id in frontend/configs/metrics-config.ts
    3. register the module id in frontend/configs/add-module-config.ts
    4. create the module file in frontend/components/modules/
"""

from pathlib import Path
from string import Template


REPO_ROOT = Path(__file__).resolve().parent.parent
MODULES_PATH = REPO_ROOT / "frontend" / "components" / "modules"
MODULES_CONFIG_PATH = REPO_ROOT / "frontend" / "configs" / "modules-config.ts"
METRICS_CONFIG_PATH = REPO_ROOT / "frontend" / "configs" / "metrics-config.ts"
ADD_MODULES_CONFIG_PATH = REPO_ROOT / "frontend" / "configs" / "add-module-config.ts"
TEMPLATE = REPO_ROOT / "scripts" / "module.tsx.template"


def _config_file_check(path: Path, const_name: str) -> str:
    try:
        config_content = path.read_text(encoding="utf-8")
    except FileNotFoundError:
        print(f"Config file {path} is missing. Skipping.")
        return ""
    
    if const_name in config_content:
        print(f"{const_name} already exists in {path}. Skipping.")
        return ""

    return config_content


def _update_modules_config(const_name: str, kebab_name: str) -> None:
    config_content = _config_file_check(path=MODULES_CONFIG_PATH, const_name=const_name)
    if not config_content:
        return

    try:
        # This writes the line: export const <const_name>_MODULE_ID = "<kebab-name>" as const;
        target_anchor = "\nexport const MODULE_IDS = ["
        if target_anchor not in config_content:
            raise ValueError(f"Could not find MODULE_IDS declaration in {MODULES_CONFIG_PATH}.")
        
        config_content = config_content.replace(
            target_anchor,
            f"export const {const_name}_MODULE_ID = \"{kebab_name}\" as const;\n{target_anchor}",
            1
        )

        # Insert new variable inside the MODULE_IDS array
        target_anchor = "] as const;"
        if target_anchor not in config_content:
            raise ValueError(f"Could not find MODULE_IDS array declaration in {MODULES_CONFIG_PATH}.")

        config_content = config_content.replace(
            target_anchor,
            f"  {const_name}_MODULE_ID,\n{target_anchor}",
            1
        )

        # Save changes back to the config file
        MODULES_CONFIG_PATH.write_text(config_content, encoding="utf-8")
        print(f"Successfully updated {MODULES_CONFIG_PATH}\n")
    except Exception as e:
        print(f"Ran into exception: {e} while trying to update {MODULES_CONFIG_PATH}. Skipping.")


def _update_metrics_config(const_name: str) -> None:
    config_content = _config_file_check(path=METRICS_CONFIG_PATH, const_name=const_name)
    if not config_content:
        return

    try:
        # This imports the module id from modules-config.ts
        target_anchor = "  type ModuleId,"
        if target_anchor not in config_content:
            raise ValueError(f"Could not find module-config import in {MODULES_CONFIG_PATH}.")
        
        config_content = config_content.replace(
            target_anchor,
            f"  {const_name}_MODULE_ID,\n{target_anchor}",
            1
        )

        # Insert new entry in AVAILABLE_MODULE_METRICS as empty to start
        target_anchor = "} satisfies Record<ModuleId, readonly ModuleMetricDefinition<MetricId>[]>;"
        if target_anchor not in config_content:
            raise ValueError(f"Could not find AVAILABLE_MODULE_METRICS declaration in {MODULES_CONFIG_PATH}.")

        config_content = config_content.replace(
            target_anchor,
            f"  [{const_name}_MODULE_ID]: [],\n{target_anchor}",
            1
        )

        # Insert new entry in DEFAULT_MODULE_METRICS as empty to start
        target_anchor = "} satisfies Record<ModuleId, MetricId[]>;"
        if target_anchor not in config_content:
            raise ValueError(f"Could not find DEFAULT_MODULE_METRICS declaration in {MODULES_CONFIG_PATH}.")

        config_content = config_content.replace(
            target_anchor,
            f"  [{const_name}_MODULE_ID]: [],\n{target_anchor}",
            1
        )

        # Save changes back to the config file
        METRICS_CONFIG_PATH.write_text(config_content, encoding="utf-8")
        print(f"Successfully updated {METRICS_CONFIG_PATH}\n")
    except Exception as e:
        print(f"Ran into exception: {e} while trying to update {METRICS_CONFIG_PATH}. Skipping.")


def _update_add_module_config(const_name: str, camel_case_name: str, kebab_name: str) -> None:
    config_content = _config_file_check(path=ADD_MODULES_CONFIG_PATH, const_name=const_name)
    if not config_content:
        return

    try:
        # This writes the import line for the module
        target_anchor = "import type { ModuleDefinition } from \"@/types/module-definition\";"
        if target_anchor not in config_content:
            raise ValueError(f"Could not find ModuleDefinition import in {ADD_MODULES_CONFIG_PATH}.")

        config_content = config_content.replace(
            target_anchor,
            f"import { {camel_case_name} } from \"@/components/modules/{kebab_name}\";\n{target_anchor}",
            1
        )

        # This imports the module id from modules-config.ts
        target_anchor = "  type ModuleId,"
        if target_anchor not in config_content:
            raise ValueError(f"Could not find module-config import in {ADD_MODULES_CONFIG_PATH}.")
        
        config_content = config_content.replace(
            target_anchor,
            f"  {const_name}_MODULE_ID,\n{target_anchor}",
            1
        )
        
        # Insert new variable inside the MODULE_IDS array
        target_anchor = "} satisfies Record<ModuleId, ModuleDefinition>;"
        if target_anchor not in config_content:
            raise ValueError(f"Could not find MODULE_LIST array declaration in {ADD_MODULES_CONFIG_PATH}.")

        config_content = config_content.replace(
            target_anchor,
            f"  [{const_name}_MODULE_ID]: {camel_case_name},\n{target_anchor}",
            1
        )

        # Save changes back to the config file
        ADD_MODULES_CONFIG_PATH.write_text(config_content, encoding="utf-8")
        print(f"Successfully updated {ADD_MODULES_CONFIG_PATH}\n")
    except Exception as e:
        print(f"Ran into exception: {e} while trying to update {ADD_MODULES_CONFIG_PATH}. Skipping.")


def _create_module_file(const_name: str, pascal_case_name: str, camel_case_name: str, 
                       title_name: str, file_name: str) -> None:
    # Create the template text
    try:
        template_text = TEMPLATE.read_text(encoding="utf-8")
    except FileNotFoundError:
        print("Template file is missing. Skipping.")
        return
    
    template = Template(template_text)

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

    # Write the new file with the filled out template
    try:
        result = template.substitute(values)
        (MODULES_PATH / file_name).write_text(result, encoding="utf-8")

        print(f"Successfully created {MODULES_PATH / file_name}\n")
    except Exception as e:
        print(f"Ran into exception: {e} while trying to create module file. Skipping.")


def main():
    # Get the full module name as ["word1", "word2", etc..]
    module_name = input("Enter the module name as seperate words (e.g., Financial Tracker): ").lower().split()

    # Generate naming formats from module_name (e.g. Financial Tracker)
    kebab_name = "-".join(module_name) # "financial-tracker"
    file_name = kebab_name + "-module.tsx" # "financial-tracker-module.tsx"
    const_name = "_".join(word.upper() for word in module_name) # "FINANCIAL_TRACKER"
    pascal_case_name = "".join(word.capitalize() for word in module_name) # "FinancialTracker"
    camel_case_name = pascal_case_name[0].lower() + pascal_case_name[1:] # "financialTracker"
    title_name = " ".join(word.capitalize() for word in module_name) # "Financial Tracker"

    _update_modules_config(const_name=const_name, kebab_name=kebab_name)
    _update_metrics_config(const_name=const_name)
    _update_add_module_config(const_name=const_name, camel_case_name=camel_case_name, 
        kebab_name=kebab_name)
    _create_module_file(const_name=const_name, pascal_case_name=pascal_case_name, 
        camel_case_name=camel_case_name, title_name=title_name, file_name=file_name)
    

if __name__ == "__main__":
    SystemExit(main())
