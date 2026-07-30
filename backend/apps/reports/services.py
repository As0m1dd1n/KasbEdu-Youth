from django.db.models import Count, Max, QuerySet

from apps.geo.models import Region
from apps.registry.models import GiftedRecord, GiftedRecordAchievement


def _scope_filter(qs: QuerySet, level: str, scope_id) -> QuerySet:
    if level == "texnikum" and scope_id:
        return qs.filter(student__texnikum_id=scope_id)
    if level == "region" and scope_id:
        return qs.filter(student__texnikum__district__region_id=scope_id)
    return qs


def _achievements_for(records: QuerySet) -> QuerySet:
    """Achievement-level rows underlying a scoped/filtered GiftedRecord
    queryset — every by-direction/level/result breakdown counts achievements
    (a student can now have several), while `records.count()` elsewhere stays
    a count of distinct students."""
    return GiftedRecordAchievement.objects.filter(gifted_record__in=records)


def summary(level: str, scope_id, year: int) -> dict:
    records = _scope_filter(GiftedRecord.objects.filter(academic_year=year), level, scope_id)
    total = records.count()
    per_direction = list(
        _achievements_for(records)
        .values("direction__name_uz", "direction__sort_order")
        .annotate(count=Count("id"))
        .order_by("direction__sort_order")
    )
    return {
        "academic_year": year,
        "level": level,
        "scope_id": scope_id,
        "total": total,
        "by_direction": [{"direction": row["direction__name_uz"], "count": row["count"]} for row in per_direction],
    }


def matrix(level: str, scope_id, year: int) -> dict:
    records = _scope_filter(GiftedRecord.objects.filter(academic_year=year), level, scope_id)
    rows = (
        _achievements_for(records)
        .values("direction__name_uz", "direction__sort_order", "gifted_record__student__texnikum__district__region__name")
        .annotate(count=Count("id"))
    )

    directions: dict[str, int] = {}
    regions: list[str] = []
    grid: dict[str, dict[str, int]] = {}

    for row in rows:
        direction = row["direction__name_uz"]
        region = row["gifted_record__student__texnikum__district__region__name"]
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
        "cells": [{"direction": d, "values": [grid.get(d, {}).get(r, 0) for r in regions]} for d in ordered_directions],
    }


def levels_report(level: str, scope_id, year: int) -> dict:
    records = _scope_filter(GiftedRecord.objects.filter(academic_year=year), level, scope_id)
    rows = (
        _achievements_for(records)
        .values("level__name_uz", "level__sort_order", "result__name_uz", "result__sort_order")
        .annotate(count=Count("id"))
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
        "levels": [{"level": lvl, "values": [grid.get(lvl, {}).get(r, 0) for r in ordered_results]} for lvl in ordered_levels],
    }


def directory_stats(level: str, scope_id) -> dict:
    """Cumulative (all academic years) breakdown by region x
    direction/field/certificate/level/result, for the map/filter view under
    Hisobotlar. Not year-scoped like the other report functions — "how many
    students have IELTS" reads as a standing total, not a per-year snapshot.
    Region key is `soato_code` (stable, matches the SVG map data), never the
    editable region name.
    """
    records = _scope_filter(GiftedRecord.objects.all(), level, scope_id)
    total_students = records.values("student_id").distinct().count()

    rows = _achievements_for(records).select_related(
        "direction", "field", "certificate", "level", "result", "gifted_record__student__texnikum__district__region"
    )

    directions: dict[str, dict] = {}
    fields: dict[str, dict] = {}
    certificates: dict[str, dict] = {}
    levels: dict[str, dict] = {}
    results: dict[str, dict] = {}
    achievements: list[dict] = []

    for row in rows:
        region = row.gifted_record.student.texnikum.district.region
        directions[str(row.direction_id)] = {"code": str(row.direction_id), "name": row.direction.name_uz}
        fields[str(row.field_id)] = {
            "code": str(row.field_id),
            "name": row.field.name_uz,
            "direction": str(row.direction_id),
        }
        if row.certificate_id:
            certificates[str(row.certificate_id)] = {
                "code": str(row.certificate_id),
                "name": row.certificate.name_uz,
                "field": str(row.field_id),
            }
        levels[str(row.level_id)] = {"code": str(row.level_id), "name": row.level.name_uz}
        results[str(row.result_id)] = {"code": str(row.result_id), "name": row.result.name_uz}
        achievements.append(
            {
                "region": region.soato_code,
                "direction": str(row.direction_id),
                "field": str(row.field_id),
                "certificate": str(row.certificate_id) if row.certificate_id else None,
                "level": str(row.level_id),
                "result": str(row.result_id),
            }
        )

    # Every region renders on the map even with zero matches in this scope —
    # left-join from Region, not from the (possibly scope-narrowed) records.
    region_counts = {
        r["student__texnikum__district__region__soato_code"]: r["count"]
        for r in records.values("student__texnikum__district__region__soato_code").annotate(
            count=Count("student_id", distinct=True)
        )
    }
    regions = [
        {"soato": r.soato_code, "name": r.name, "students": region_counts.get(r.soato_code, 0)}
        for r in Region.objects.filter(is_active=True)
    ]

    return {
        "total_students": total_students,
        "regions": regions,
        "directions": list(directions.values()),
        "fields": list(fields.values()),
        "certificates": list(certificates.values()),
        "levels": list(levels.values()),
        "results": list(results.values()),
        "achievements": achievements,
    }


def dynamics(level: str, scope_id, years: list[int]) -> dict:
    per_year = []
    # A student's BEST level that year represents them for the improved/
    # same/declined comparison below — with multiple achievements per year
    # now possible, "did this student's result improve" means their best one.
    student_best_level_by_year: dict[int, dict[int, int]] = {}

    for year in sorted(years):
        records = _scope_filter(GiftedRecord.objects.filter(academic_year=year), level, scope_id)
        total = records.count()
        achievements = _achievements_for(records)
        by_level = list(achievements.values("level__name_uz").annotate(count=Count("id")))
        per_year.append(
            {
                "academic_year": year,
                "total": total,
                "by_level": [{"level": row["level__name_uz"], "count": row["count"]} for row in by_level],
            }
        )
        best = achievements.values("gifted_record__student_id").annotate(best_level=Max("level__sort_order"))
        student_best_level_by_year[year] = {row["gifted_record__student_id"]: row["best_level"] for row in best}

    progression = {"improved": 0, "same": 0, "declined": 0}
    sorted_years = sorted(years)
    for prev_year, next_year in zip(sorted_years, sorted_years[1:]):
        prev_map = student_best_level_by_year.get(prev_year, {})
        next_map = student_best_level_by_year.get(next_year, {})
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
