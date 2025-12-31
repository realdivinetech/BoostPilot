export function jsonError(message: string, status: number = 400) {
  return {
    body: JSON.stringify({ error: message }),
    init: { status, headers: { 'Content-Type': 'application/json' } },
  }
}

export function ok(body: any = {}) {
  return {
    body: JSON.stringify(body),
    init: { status: 200, headers: { 'Content-Type': 'application/json' } },
  }
}
