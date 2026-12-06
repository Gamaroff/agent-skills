/**
 * A ref-name "guard" that admits every value (task.354, Control B). Probed through the
 * `git-ref-name` sink nothing is refused, so the verdict is `absent`.
 */
export function acceptAll() {
  return true;
}
