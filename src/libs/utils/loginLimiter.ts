import Errors, { HttpCode, Message } from "../Errors";

const MAX_ATTEMPTS = 5;
const WINDOW = 1000 * 60 * 15;

interface Attempt {
  count: number;
  endsAt: number;
}

const attempts = new Map<string, Attempt>();

const getKey = (ip: string | undefined, nick: string) => `${ip}:${nick}`;

export const countLoginAttempt = (ip: string | undefined, nick: string) => {
  const now = Date.now();
  attempts.forEach((attempt, key) => {
    if (attempt.endsAt < now) attempts.delete(key);
  });

  const key = getKey(ip, nick);
  const attempt = attempts.get(key) ?? { count: 0, endsAt: now + WINDOW };
  attempt.count++;
  attempts.set(key, attempt);

  if (attempt.count > MAX_ATTEMPTS) {
    const error = new Errors(
      HttpCode.TOO_MANY_REQUESTS,
      Message.TOO_MANY_LOGINS,
    );
    error.waitSeconds = Math.ceil((attempt.endsAt - now) / 1000);
    throw error;
  }
};

export const clearLoginAttempts = (ip: string | undefined, nick: string) => {
  attempts.delete(getKey(ip, nick));
};
