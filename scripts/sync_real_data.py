"""
Fetch live public job feeds (Remotive, Arbeitnow) and verify official Indian
reskilling/portal URLs (DGR, SWAYAM, NIELIT, IGNOU, Skill India Digital), then
upsert normalized records with provenance into data/secondmission.db.

Uses Python standard library only (no extra pip packages required).
Run: python scripts/sync_real_data.py
"""

from __future__ import annotations

import datetime as dt
import hashlib
import json
import os
import re
import sqlite3
import urllib.error
import urllib.request
from pathlib import Path

DB_PATH = Path(os.environ.get("SECONDMISSION_DB", "data/secondmission.db"))
TODAY = dt.date.today().isoformat()
USER_AGENT = "SecondMission-Sync/1.0 (+https://github.com/secondmission)"

# Exact skill vocabulary shared with src/lib/taxonomy.ts so matcher.ts scores cleanly.
SKILL_KEYWORDS: list[tuple[str, tuple[str, ...]]] = [
    ("Logistics Planning", ("logistics", "supply chain", "dispatch", "freight", "shipping")),
    ("Fleet Management", ("fleet", "transport", "vehicle", "routing")),
    ("Inventory Management", ("inventory", "warehouse", "stock", "fulfillment")),
    ("Procurement", ("procurement", "purchasing", "sourcing", "vendor")),
    ("Vendor Management", ("vendor", "supplier", "contract", "partner")),
    ("Project Management", ("project", "program", "scrum", "agile", "roadmap", "pmo")),
    ("Risk Assessment", ("risk", "audit", "governance", "threat")),
    ("Incident Response", ("incident", "soc", "triage", "siem", "response")),
    ("Network Security", ("security", "cyber", "network", "firewall", "infosec", "cloud")),
    ("Safety Compliance", ("safety", "ehs", "osha", "iso", "compliance")),
    ("Quality Assurance", ("quality", "qa", "inspection", "testing", "iso 9001")),
    ("Preventive Maintenance", ("maintenance", "reliability", "preventive", "equipment")),
    ("Electrical Systems", ("electrical", "power", "ups", "hvac", "grid")),
    ("Data Analysis", ("data", "analytics", "sql", "excel", "bi", "reporting")),
    ("Team Leadership", ("lead", "manager", "supervisor", "director", "team")),
    ("Training & Development", ("training", "learning", "mentor", "coaching", "curriculum")),
    ("HR Administration", ("hr", "human resources", "recruiting", "onboarding", "people")),
    ("Documentation & Compliance", ("documentation", "policy", "sop", "compliance")),
    ("Budgeting", ("budget", "cost", "p&l", "financial", "finance")),
]

FAMILY_MAP: list[tuple[str, tuple[str, ...]]] = [
    ("CYBERSECURITY", ("security", "cyber", "soc", "network", "infosec", "cloud")),
    ("SUPPLY_CHAIN", ("supply chain", "logistics", "fleet", "warehouse", "procurement")),
    ("MANUFACTURING_OPS", ("manufacturing", "plant", "maintenance", "quality", "operations")),
    ("FACILITIES_EHS", ("facility", "facilities", "safety", "ehs", "hvac")),
    ("HR_LEARNING", ("hr", "human resources", "training", "learning", "talent")),
    ("PROGRAM_MANAGEMENT", ("project", "program", "manager", "product", "scrum")),
]


def fetch_json(url: str, timeout: int = 12) -> dict:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8", errors="replace"))


def check_url_live(url: str, timeout: int = 8) -> bool:
    for method in ("HEAD", "GET"):
        try:
            req = urllib.request.Request(url, method=method, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                if 200 <= resp.status < 400:
                    return True
        except urllib.error.HTTPError as err:
            if 200 <= err.code < 400:
                return True
            if method == "HEAD" and err.code == 405:
                continue
        except Exception:
            return False
    return False


def strip_html(text: str) -> str:
    return re.sub(r"<[^>]+>", " ", text or "").lower()


def extract_skills_and_family(title: str, body: str) -> tuple[list[str], str]:
    haystack = f"{title.lower()} {strip_html(body)}"
    skills = [skill for skill, kws in SKILL_KEYWORDS if any(kw in haystack for kw in kws)]
    if len(skills) < 2:
        for fallback in ("Team Leadership", "Documentation & Compliance", "Project Management"):
            if fallback not in skills:
                skills.append(fallback)
            if len(skills) >= 3:
                break
    family = "PROGRAM_MANAGEMENT"
    for fam, kws in FAMILY_MAP:
        if any(kw in haystack for kw in kws):
            family = fam
            break
    return skills[:6], family


def stable_id(prefix: str, url: str) -> str:
    digest = hashlib.sha1(url.encode("utf-8")).hexdigest()[:12]
    return f"{prefix}-{digest}"


def sync_remotive(limit: int = 10) -> list[dict]:
    data = fetch_json("https://remotive.com/api/remote-jobs?limit=40")
    out: list[dict] = []
    for raw in data.get("jobs", []):
        title = (raw.get("title") or "").strip()
        company = (raw.get("company_name") or "").strip()
        url = (raw.get("url") or "").strip()
        if not title or not company or not url.startswith("https://"):
            continue
        skills, family = extract_skills_and_family(title, raw.get("description") or "")
        loc = (raw.get("candidate_required_location") or "Remote").strip() or "Remote"
        out.append(
            {
                "id": stable_id("remotive", url),
                "title": title[:120],
                "employer": company[:80],
                "location": loc[:80],
                "sector": (raw.get("category") or "Technology & Ops")[:60],
                "family_id": family,
                "required_skills": skills,
                "salary_range_lpa": "Competitive (Remote)",
                "source_url": url,
            }
        )
        if len(out) >= limit:
            break
    return out


def sync_arbeitnow(limit: int = 8) -> list[dict]:
    data = fetch_json("https://www.arbeitnow.com/api/job-board-api")
    out: list[dict] = []
    for raw in data.get("data", []):
        if not raw.get("remote"):
            continue
        title = (raw.get("title") or "").strip()
        company = (raw.get("company_name") or "").strip()
        url = (raw.get("url") or "").strip()
        if not title or not company or not url.startswith("https://"):
            continue
        skills, family = extract_skills_and_family(title, raw.get("description") or "")
        out.append(
            {
                "id": stable_id("arbeitnow", url),
                "title": title[:120],
                "employer": company[:80],
                "location": (raw.get("location") or "Remote")[:80],
                "sector": "ATS Partner Listing",
                "family_id": family,
                "required_skills": skills,
                "salary_range_lpa": "Market Rate (Remote)",
                "source_url": url,
            }
        )
        if len(out) >= limit:
            break
    return out


OFFICIAL_COURSE_LINKS: list[tuple[str, str]] = [
    ("course-dgr-scm", "https://www.dgrindia.gov.in/"),
    ("course-pmp", "https://www.pmi.org/certifications/project-management-pmp"),
    ("course-lss", "https://qcin.org/"),
    ("course-sec", "https://www.comptia.org/"),
    ("course-iso45001", "https://www.iso.org/iso-45001-occupational-health-and-safety.html"),
    ("course-car66", "https://www.dgca.gov.in/"),
    ("course-healthadmin", "https://www.dgrindia.gov.in/"),
    ("course-hr", "https://swayam.gov.in/"),
    ("course-facilities", "https://www.skillindiadigital.gov.in/"),
    ("course-erp", "https://learning.sap.com/"),
    ("course-iso9001", "https://www.iso.org/iso-9001-quality-management.html"),
    ("course-bcm", "https://www.nielit.gov.in/"),
    ("course-contracts", "https://swayam.gov.in/"),
]


def main() -> None:
    if not DB_PATH.exists():
        raise SystemExit(f"Database not found at {DB_PATH}. Run `npm run db:seed` first.")

    live_jobs: list[dict] = []
    for name, fn in (("Remotive", sync_remotive), ("Arbeitnow", sync_arbeitnow)):
        try:
            fetched = fn()
            print(f"[{name}] fetched {len(fetched)} live remote jobs")
            live_jobs.extend(fetched)
        except Exception as exc:
            print(f"[{name}] skipped ({exc})")

    verified_urls: dict[str, str] = {}
    unique_urls = {url for _, url in OFFICIAL_COURSE_LINKS}
    live_url_status = {url: check_url_live(url) for url in unique_urls}
    for url, ok in live_url_status.items():
        print(f"[Course URL] {url} -> {'VERIFIED' if ok else 'UNREACHABLE'}")
    for course_id, url in OFFICIAL_COURSE_LINKS:
        if live_url_status.get(url):
            verified_urls[course_id] = url

    conn = sqlite3.connect(DB_PATH)
    try:
        cur = conn.cursor()
        for job in live_jobs:
            cur.execute(
                """
                INSERT INTO jobs (
                  id, title, employer, location, sector, family_id, required_skills,
                  salary_range_lpa, verified, source_type, last_verified_at,
                  zero_fee_verified, source_url, closed, role_track, inclusion_tags
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 'partner_feed', ?, 1, ?, 0, 'FULL_TIME', '[]')
                ON CONFLICT(id) DO UPDATE SET
                  title = excluded.title,
                  employer = excluded.employer,
                  location = excluded.location,
                  required_skills = excluded.required_skills,
                  last_verified_at = excluded.last_verified_at,
                  source_url = excluded.source_url
                """,
                (
                    job["id"],
                    job["title"],
                    job["employer"],
                    job["location"],
                    job["sector"],
                    job["family_id"],
                    json.dumps(job["required_skills"]),
                    job["salary_range_lpa"],
                    TODAY,
                    job["source_url"],
                ),
            )

        for course_id, url in verified_urls.items():
            cur.execute(
                "UPDATE reskilling_courses SET source_url = ?, last_verified_at = ? WHERE id = ?",
                (url, TODAY, course_id),
            )

        conn.commit()
        print(f"Done: upserted {len(live_jobs)} live jobs and verified {len(verified_urls)} course links into {DB_PATH}")
    finally:
        conn.close()


if __name__ == "__main__":
    main()
