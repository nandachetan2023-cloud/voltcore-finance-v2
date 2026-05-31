import openpyxl
import os

def analyze_excel_file(filepath):
    print(f"\n=== Analyzing {filepath} ===")
    try:
        workbook = openpyxl.load_workbook(filepath, read_only=True, data_only=True)
        print(f"Sheets: {workbook.sheetnames}")
        for sheet_name in workbook.sheetnames:
            sheet = workbook[sheet_name]
            print(f"\nSheet: {sheet_name}")
            # Get the header (first row)
            header = []
            for cell in sheet[1]:
                header.append(cell.value)
            print(f"Header: {header}")
            # Print first 5 rows of data
            print("First 5 rows:")
            for i, row in enumerate(sheet.iter_rows(min_row=2, max_row=6, values_only=True), start=2):
                print(f"Row {i}: {row}")
        workbook.close()
    except Exception as e:
        print(f"Error analyzing {filepath}: {e}")

if __name__ == "__main__":
    excel_files = [
        r"public\employee-import-template.xlsx",
        r"excels\sample-employee(6)(1).xlsx",
        r"download\voltcore_erp_module_summary.xlsx"
    ]
    for file in excel_files:
        if os.path.exists(file):
            analyze_excel_file(file)
        else:
            print(f"File not found: {file}")