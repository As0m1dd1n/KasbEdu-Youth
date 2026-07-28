from openpyxl import Workbook
from openpyxl.styles import Font


def _header_row(ws, headers: list[str]):
    ws.append(headers)
    for cell in ws[ws.max_row]:
        cell.font = Font(bold=True)


def build_summary_workbook(data: dict) -> Workbook:
    wb = Workbook()
    ws = wb.active
    ws.title = "Umumiy ro'yxat"
    ws.append([f"{data['academic_year']}-o'quv yili — jami iqtidorli yoshlar: {data['total']}"])
    ws.append([])
    _header_row(ws, ["Yo'nalish", "Soni"])
    for row in data["by_direction"]:
        ws.append([row["direction"], row["count"]])
    return wb


def build_matrix_workbook(data: dict) -> Workbook:
    wb = Workbook()
    ws = wb.active
    ws.title = "Yo'nalish x hudud"
    _header_row(ws, ["Yo'nalish", *data["regions"]])
    for row in data["cells"]:
        ws.append([row["direction"], *row["values"]])
    return wb


def build_levels_workbook(data: dict) -> Workbook:
    wb = Workbook()
    ws = wb.active
    ws.title = "Daraja va natija"
    _header_row(ws, ["Daraja", *data["results"]])
    for row in data["levels"]:
        ws.append([row["level"], *row["values"]])
    return wb
