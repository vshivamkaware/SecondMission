import { count, getDb } from "../src/lib/db";

getDb();

const tables = [
  "veteran_profiles",
  "jobs",
  "reskilling_courses",
  "mentors",
  "family_tasks",
  "impact_events",
] as const;

for (const table of tables) {
  console.log(`${table}: ${count(`SELECT COUNT(*) AS n FROM ${table}`)}`);
}
