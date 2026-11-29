import { fail, getDemoRole, ok, readJson } from "@/lib/http";
import { ACTIVE_VETERAN_ID, getProfile, listFamilyTasks, setFamilySharing, setFamilyTaskDone } from "@/lib/repo";
import { asObject, parseId } from "@/lib/validate";

export const dynamic = "force-dynamic";

function snapshot() {
  const shareEnabled = getProfile()?.shareFamilyProgress ?? false;
  const tasks = listFamilyTasks(ACTIVE_VETERAN_ID);
  return { shareEnabled, tasks };
}

/** The family view is gated server-side: when the veteran's lock is OFF, no progress is returned. */
export async function GET(request: Request): Promise<Response> {
  const { shareEnabled, tasks } = snapshot();
  if (getDemoRole(request) === "veteran" || shareEnabled) {
    return ok({ shareEnabled, tasks, progress: { done: tasks.filter((t) => t.done).length, total: tasks.length } });
  }
  return ok({ shareEnabled: false, tasks: null, progress: null });
}

/** Veteran-only: tick a checklist item and/or change the sharing permission. */
export async function PATCH(request: Request): Promise<Response> {
  if (getDemoRole(request) !== "veteran") return fail(403, "Only the veteran controls the family hub.");
  const body = asObject(await readJson(request));
  if (!body) return fail(400, "Request body must be a JSON object.");

  const hasTask = body.taskId !== undefined || body.done !== undefined;
  const hasShare = body.shareFamilyProgress !== undefined;
  if (!hasTask && !hasShare) return fail(400, "Provide taskId with done, or shareFamilyProgress.");

  if (hasTask) {
    const taskId = parseId(body.taskId);
    if (!taskId || typeof body.done !== "boolean") return fail(400, "taskId and boolean done are required.");
    if (!setFamilyTaskDone(taskId, ACTIVE_VETERAN_ID, body.done)) return fail(404, "Task not found.");
  }
  if (hasShare) {
    if (typeof body.shareFamilyProgress !== "boolean") return fail(400, "shareFamilyProgress must be a boolean.");
    setFamilySharing(body.shareFamilyProgress);
  }

  const { shareEnabled, tasks } = snapshot();
  return ok({ shareEnabled, tasks, progress: { done: tasks.filter((t) => t.done).length, total: tasks.length } });
}
