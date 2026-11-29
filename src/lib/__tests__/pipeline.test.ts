import { describe, expect, it } from "vitest";
import { canEmployerMove, canVeteranRespond, employerMoves, isApplicationStatus, veteranMessage } from "../pipeline";

describe("hiring pipeline", () => {
  it("lets an employer move forward one step or decline, never skip or reopen", () => {
    expect(employerMoves("SUBMITTED")).toEqual(["SHORTLISTED", "DECLINED"]);
    expect(employerMoves("SHORTLISTED")).toEqual(["INTERVIEW", "DECLINED"]);
    expect(employerMoves("INTERVIEW")).toEqual(["DECLINED"]);
    expect(canEmployerMove("SUBMITTED", "INTERVIEW")).toBe(false);
    for (const terminal of ["DECLINED", "PLACED", "ACCEPTED", "UNKNOWN", "toString", "__proto__"]) expect(employerMoves(terminal), terminal).toEqual([]);
    expect(canEmployerMove("SUBMITTED", "PLACED")).toBe(false);
  });

  it("lets a veteran answer only an open invite, with accept or decline", () => {
    expect(canVeteranRespond("SUBMITTED", "ACCEPTED")).toBe(true);
    expect(canVeteranRespond("SUBMITTED", "DECLINED")).toBe(true);
    expect(canVeteranRespond("ACCEPTED", "DECLINED")).toBe(false);
    expect(canVeteranRespond("SUBMITTED", "PLACED")).toBe(false);
  });

  it("recognises only real statuses", () => {
    expect(isApplicationStatus("SHORTLISTED")).toBe(true);
    expect(isApplicationStatus("toString")).toBe(false);
    expect(isApplicationStatus(5)).toBe(false);
  });

  it("writes a plain message for each decision", () => {
    for (const move of ["SHORTLISTED", "INTERVIEW", "DECLINED"] as const) {
      const m = veteranMessage(move, "Fleet Lead", "Acme");
      expect(m.title).toContain("Fleet Lead");
      expect(m.body).toContain("Acme");
    }
    expect(veteranMessage("DECLINED", "Fleet Lead", "Acme").body).toMatch(/not taking/);
  });
});
