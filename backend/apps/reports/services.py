from django.db.models import Count, QuerySet

from apps.registry.models import GiftedRecord


def _scope_filter(qs: QuerySet, level: str, scope_id) -> QuerySet:
    if level == "texnikum" and scope_id:
        return qs.filter(student__texnikum_id=scope_id)
    if level == "region" and scope_id:
        return qs.filter(student__texnikum__district__region_id=scope_id)
    return qs


def summary(level: str, scope_id, year: int) -> dict:
    qs = _scope_filter(GiftedRecord.objects.filter(academic_year=year), level, scope_id)
    total = qs.count()
    per_direction = list(
        qs.values("direction__name_uz", "direction__sort_order")
        .annotate(count=Count("id"))
        .order_by("direction__sort_order")
    )
    return {
        "academic_year": year,
        "level": level,
        "scope_id": scope_id,
        "total": total,
        "by_direction": [
            {"direction": row["direction__name_uz"], "count": row["count"]} for row in per_direction
        ],
    }


def matrix(level: str, scope_id, year: int) -> dict:
    qs = _scope_filter(GiftedRecord.objects.filter(academic_year=year), level, scope_id)
    rows = qs.values(
        "direction__name_uz", "direction__sort_order", "student__texnikum__district__region__name"
    ).annotate(count=Count("id"))

    directions: dict[str, int] = {}
    regions: list[str] = []
    grid: dict[str, dict[str, int]] = {}

    for row in rows:
        direction = row["direction__name_uz"]
        region = row["student__texnikum__district__region__name"]
        directions[direction] = row["direction__sort_order"]
        if region not in regions:
            regions.append(region)
        grid.setdefault(direction, {})[region] = row["count"]

    regions.sort()
    ordered_directions = sorted(directions, key=lambda d: directions[d])

    return {
        "academic_year": year,
        "regions": regions,
        "directions": ordered_directions,
        "cells": [
            {"direction": d, "values": [grid.get(d, {}).get(r, 0) for r in regions]}
            for d in ordered_directions
        ],
    }


def levels_report(level: str, scope_id, year: int) -> dict:
    qs = _scope_filter(GiftedRecord.objects.filter(academic_year=year), level, scope_id)
    rows = qs.values("level__name_uz", "level__sort_order", "result__name_uz", "result__sort_order").annotate(
        count=Count("id")
    )

    level_names = {row["level__name_uz"]: row["level__sort_order"] for row in rows}
    result_names = {row["result__name_uz"]: row["result__sort_order"] for row in rows}
    grid: dict[str, dict[str, int]] = {}
    for row in rows:
        grid.setdefault(row["level__name_uz"], {})[row["result__name_uz"]] = row["count"]

    ordered_levels = sorted(level_names, key=lambda x: level_names[x])
    ordered_results = sorted(result_names, key=lambda x: result_names[x])

    return {
        "academic_year": year,
        "results": ordered_results,
        "levels": [
            {"level": lvl, "values": [grid.get(lvl, {}).get(r, 0) for r in ordered_results]}
            for lvl in ordered_levels
        ],
    }


def dynamics(level: str, scope_id, years: list[int]) -> dict:
    per_year = []
    student_levels_by_year: dict[int, dict[int, int]] = {}

    for year in sorted(years):
        qs = _scope_filter(GiftedRecord.objects.filter(academic_year=year), level, scope_id)
        total = qs.count()
        by_level = list(qs.values("level__name_uz").annotate(count=Count("id")))
        per_year.append({"academic_year": year, "total": total, "by_level": [
            {"level": row["level__name_uz"], "count": row["count"]} for row in by_level
        ]})
        student_levels_by_year[year] = dict(
            qs.values_list("student_id", "level__sort_order")
        )

    progression = {"improved": 0, "same": 0, "declined": 0}
    sorted_years = sorted(years)
    for prev_year, next_year in zip(sorted_years, sorted_years[1:]):
        prev_map = student_levels_by_year.get(prev_year, {})
        next_map = student_levels_by_year.get(next_year, {})
        for student_id, prev_level in prev_map.items():
            if student_id in next_map:
                next_level = next_map[student_id]
                if next_level > prev_level:
                    progression["improved"] += 1
                elif next_level == prev_level:
                    progression["same"] += 1
                else:
                    progression["declined"] += 1

    return {"years": per_year, "progression": progression}
