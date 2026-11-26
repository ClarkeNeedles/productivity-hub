"""
This is a script for creating the skeleton for a new metric
for the frontend.

This script relies heavily on the current structure of the
metrics-config.ts and thus may break if that file changes.

This script also generates the metric based on a template
located in scripts/metric.tsx.template.

The steps required for registering a new metric are:
    1. register the metric id in configs/metrics-config.ts
    2. Create the metric file in components/metrics/
"""

from pathlib import Path
from string import Template


REPO_ROOT = Path(__file__).resolve().parent.parent
MODULES_PATH = REPO_ROOT / "frontend" / "components" / "metrics"
MODULES_CONFIG_PATH = REPO_ROOT / "frontend" / "configs" / "metrics-config.ts"
TEMPLATE = REPO_ROOT / "scripts" / "metric.tsx.template"


def update_modules_config(const_name: str, kebab_name: str) -> None:
    # Update the modules-config.ts first
    try:
        config_content = MODULES_CONFIG_PATH.read_text(encoding="utf-8")
    except FileNotFoundError:
        print("Config file is missing. Skipping.")
        return
    
    if const_name in config_content:
        print(f"{const_name} already exists. Skipping.")
        return

    try:
        # This writes the line: export const <const_name>_MODULE_ID = "<kebab-name>" as const;
        target_anchor = "\nexport const MODULE_IDS = ["
        if target_anchor not in config_content:
            raise ValueError("Could not find MODULE_IDS declaration in file.")
        
        config_content = config_content.replace(
            target_anchor,
            f"export const {const_name}_MODULE_ID = \"{kebab_name}\" as const;\n{target_anchor}",
            1
        )

        # Insert new variable inside the MODULE_IDS array
        array_end = "] as const;"
        if array_end not in config_content:
            raise ValueError("Could not find MODULE_IDS array declaration in file.")

        config_content = config_content.replace(
            array_end,
            f"  {const_name}_MODULE_ID,\n{array_end}",
            1
        )

        # Save changes back to the config file
        MODULES_CONFIG_PATH.write_text(config_content, encoding="utf-8")
        print("Successfully updated frontend/configs/module-configs.ts\n")
    except Exception as e:
        print(f"Ran into exception: {e} while trying to update config file. Skipping.")


def create_module_file(const_name: str, pascal_case_name: str, camel_case_name: str, 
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

    update_modules_config(const_name=const_name, kebab_name=kebab_name)
    create_module_file(const_name=const_name, pascal_case_name=pascal_case_name, 
        camel_case_name=camel_case_name, title_name=title_name, file_name=file_name)
    

if __name__ == "__main__":
    SystemExit(main())