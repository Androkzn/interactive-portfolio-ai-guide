const challengeInputCueKey = "site-race:challenge-input";

export function queueChallengeInputCue() {
  try {
    sessionStorage.setItem(challengeInputCueKey, String(Date.now()));
  } catch {
    // The link still works if the browser disables session storage.
  }
}

export function takeChallengeInputCue() {
  try {
    const requestedAt = Number(sessionStorage.getItem(challengeInputCueKey));
    sessionStorage.removeItem(challengeInputCueKey);
    return requestedAt > 0 && Date.now() - requestedAt < 15_000;
  } catch {
    return false;
  }
}
