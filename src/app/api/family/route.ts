import { authorize, fail, ok, readJson } from "@/lib/http";
import { getProfile, listFamilyTasks, setFamilySharing, setFamilyTaskDone } from "@/lib/repo";
import { SPOUSE_PATHWAYS } from "@/lib/spouse-pathways";
import { asObject, parseId } from "@/lib/validate";

export const dynamic = "force-dynamic";

function snapshot(veteranId: string) {
  const shareEnabled = getProfile(veteranId)?.shareFamilyProgress ?? false;
  const tasks = listFamilyTasks(veteranId);
  return {
    shareEnabled,
    tasks,
    progress: { done: tasks.filter((t) => t.done).length, total: tasks.length },
    spousePathways: SPOUSE_PATHWAYS,
  };
}

/**
 * A veteran reads their own checklist. A family account reads only the veteran it follows, and only while
 * that veteran's sharing lock is ON: the gate is enforced here, not in the interface.
 */
export async function GET(request: Request): Promise<Response> {
  const actor = authorize(request, ["veteran", "family"], "Employers cannot view a family checklist.");
  if (actor instanceof Response) return actor;
  if (!actor.veteranId) return fail(404, "No veteran is linked to this account.");

  const data = snapshot(actor.veteranId);
  if (actor.role === "veteran" || data.shareEnabled) return ok(data);
  return ok({ shareEnabled: false, tasks: null, progress: null, spousePathways: null });
}

/** Veteran-only: tick a checklist item and/or change the sharing permission. */
export async function PATCH(request: Request): Promise<Response> {
  const actor = authorize(request, ["veteran"], "Only the veteran controls the family hub.");
  if (actor instanceof Response) return actor;
  if (!actor.veteranId) return fail(500, "Your account has no veteran profile.");
  const body = asObject(await readJson(request));
  if (!body) return fail(400, "Request body must be a JSON object.");

  const hasTask = body.taskId !== undefined || body.done !== undefined;
  const hasShare = body.shareFamilyProgress !== undefined;
  if (!hasTask && !hasShare) return fail(400, "Provide taskId with done, or shareFamilyProgress.");

  if (hasTask) {
    const taskId = parseId(body.taskId);
    if (!taskId || typeof body.done !== "boolean") return fail(400, "taskId and boolean done are required.");
    if (!setFamilyTaskDone(taskId, actor.veteranId, body.done)) return fail(404, "Task not found.");
  }
  if (hasShare) {
    if (typeof body.shareFamilyProgress !== "boolean") return fail(400, "shareFamilyProgress must be a boolean.");
    setFamilySharing(actor.veteranId, body.shareFamilyProgress);
  }
  return ok(snapshot(actor.veteranId));
}
