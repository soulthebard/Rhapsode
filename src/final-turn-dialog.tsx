/** Asked when Advance would complete the turn of a singer who is marked for removal after it. */
import type { FinalTurnDecision } from "./domain/queue";
import { Dialog } from "./ui/dialog";

export function FinalTurnDialog({ username, nextUsername, copy, choose, onCancel }: {
  username: string;
  /** Who plays next if the singer is removed, or if they are kept and others are waiting. */
  nextUsername: string | undefined;
  /** Advance & Copy: the announcement is copied only after the confirmed change is saved. */
  copy: boolean;
  choose: (decision: FinalTurnDecision) => void;
  onCancel: () => void;
}) {
  return <Dialog title={`${username} is on their final turn`} size="small" onDismiss={onCancel} footer={<>
    <button type="button" className="button" data-autofocus onClick={onCancel}>Cancel</button>
    <button type="button" className="button" onClick={() => choose("keep")}>Keep &amp; Advance</button>
    <button type="button" className="button button--danger" onClick={() => choose("remove")}>Remove &amp; Advance</button>
  </>}>
    <p>{username} is marked to be removed from this session after their turn.</p>
    <ul className="final-turn__outcomes">
      <li><strong>Remove &amp; Advance</strong> completes their performance and removes them from this session.{" "}
        {nextUsername ? `${nextUsername} becomes Now Playing.` : "No one else is queued, so the queue will be empty."}
        {" "}Their directory record is kept.</li>
      <li><strong>Keep &amp; Advance</strong> completes their performance, clears the removal mark, and moves them
        to the bottom of the queue{nextUsername ? "" : " (they stay Now Playing, as no one else is waiting)"}.</li>
      <li><strong>Cancel</strong> changes nothing.</li>
    </ul>
    {copy && <p className="muted">The announcement is copied only after the change is saved.</p>}
  </Dialog>;
}
