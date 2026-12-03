"""
This is a script for creating the skeleton for a new metric
for the frontend.

This script relies heavily on the current structure of the
config files and thus may break if those file changes.

This script also generates the metric based on a template
located in scripts/metric.tsx.template.

The steps required for registering a new module are:
    1. register the metric id in frontend/configs/metrics-config.ts
    2. Create the metric file in frontend/components/metrics/
"""

from pathlib import Path
from string import Template


REPO_ROOT = Path(__file__).resolve().parent.parent
METRICS_PATH = REPO_ROOT / "frontend" / "components" / "metrics"
METRICS_CONFIG_PATH = REPO_ROOT / "frontend" / "configs" / "metrics-config.ts"
TEMPLATE = REPO_ROOT / "scripts" / "metric.tsx.template"


def _update_metrics_config(kebab_name: str, pascal_case_name: str) -> None:
    try:
        config_content = METRICS_CONFIG_PATH.read_text(encoding="utf-8")
    except FileNotFoundError:
        print(f"Config file {METRICS_CONFIG_PATH} is missing. Skipping.")
        return
    
    if kebab_name in config_content:
        print(f"{kebab_name} already exists in {METRICS_CONFIG_PATH}. Skipping.")
        return

    try:
        anchor = "// import { Metric } from ..."
        if anchor not in config_content:
            raise ValueError(f"Could not find anchor {anchor} in {METRICS_CONFIG_PATH}.")
        
        config_content = config_content.replace(
            anchor, 
            f"import {{ {pascal_case_name}Metric }} from \"@/components/metrics/{kebab_name}-metric\";\n" + anchor, 
            1
        )

        anchor = "] as const;"
        if anchor not in config_content:
            raise ValueError(f"Could not find anchor {anchor} in {METRICS_CONFIG_PATH}.")
        
        config_content = config_content.replace(
            anchor, 
            f"  \"{kebab_name}\",\n" + anchor, 
            1
        )

        METRICS_CONFIG_PATH.write_text(config_content, encoding="utf-8")
        print(f"Successfully updated {METRICS_CONFIG_PATH}\n")
    except Exception as e:
        print(f"Ran into exception: {e} while trying to update {METRICS_CONFIG_PATH}. Skipping.")


def _create_metric_file(pascal_case_name: str, file_name: str) -> None:
    file_path = METRICS_PATH / file_name

    if file_path.exists():
        answer = input(f"{file_name} already exists, overwrite? (y/N): ").strip().lower()
        if answer != "y":
            print(f"Skipping creation of {file_name}")
            return

    # Create the template text
    try:
        template_text = TEMPLATE.read_text(encoding="utf-8")
    except FileNotFoundError:
        print("Template file is missing. Skipping.")
        return
    
    template = Template(template_text)

    # Fill out the template values
    values = {
        "pascal_case_name": pascal_case_name,
    }

    # Write the new file with the filled out template
    try:
        result = template.substitute(values)
        file_path.write_text(result, encoding="utf-8")

        print(f"Successfully created {file_path}")
    except Exception as e:
        print(f"Ran into exception: {e} while trying to create {file_path}. Skipping.")


def main():
    # Get the full metric name as ["word1", "word2", etc..]
    metric_name = input("Enter the metric name as seperate words (e.g., Best Streak): ").lower().split()

    # Generate naming formats from metric_name (e.g. Best Streak)
    kebab_name = "-".join(metric_name) # "best-streak"
    file_name = kebab_name + "-metric.tsx" # "best-steak-metric.tsx"
    pascal_case_name = "".join(word.capitalize() for word in metric_name) # "BestStreak"

    _create_metric_file(pascal_case_name=pascal_case_name, file_name=file_name)
    _update_metrics_config(kebab_name=kebab_name, pascal_case_name=pascal_case_name)

    print("\nYour next steps are to:\n" \
        f"  1. Start writing the code for {pascal_case_name}Metric component in " \
        f"frontend/components/metrics/{file_name}\n"
        f"  2. Utilize the metric for whatever ModulePage you want in frontend/components/modules/\n"
        f"  3. Wire up the component in DEFAULT_MODULE_METRICS and AVAILABLE_MODULE_METRICS " \
        f"for the appropriate module in configs/metrics-config.ts\n")
    

if __name__ == "__main__":
    SystemExit(main())
