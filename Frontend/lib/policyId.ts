const OBJECT_ID_PATTERN = /^[a-f\d]{24}$/i;

export function isValidObjectId(value: unknown): value is string {
  return typeof value === "string" && OBJECT_ID_PATTERN.test(value.trim());
}

export function getPolicyObjectId(policy: {
  policy_id?: string | null;
  _id?: string | null;
}): string | null {
  const candidates = [policy._id, policy.policy_id];
  for (const candidate of candidates) {
    if (isValidObjectId(candidate)) {
      return candidate.trim();
    }
  }
  return null;
}

export function extractApiErrorMessage(
  body: unknown,
  fallback: string,
): string {
  if (typeof body === "string" && body.trim()) {
    return body;
  }
  if (typeof body === "object" && body !== null) {
    if ("detail" in body && typeof body.detail === "string" && body.detail.trim()) {
      return body.detail;
    }
    if ("error" in body && typeof body.error === "string" && body.error.trim()) {
      return body.error;
    }
    if (
      "message" in body &&
      typeof body.message === "string" &&
      body.message.trim()
    ) {
      return body.message;
    }
  }
  return fallback;
}

export async function readApiPayload(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}
