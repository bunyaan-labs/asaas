# Trust Layer & Proposals

Every write action the AI suggests is wrapped in a Proposal — a reversible, auditable change request.

## Proposal Lifecycle

A proposal moves through these states: pending → approved → applying → applied. Admins can also reject or cancel a proposal at any stage before it is applied.

## Risk Levels

Each proposal is scored low, medium, high, or critical based on the number of affected documents, field types, and operation type (create/update/delete).

## Approving a Proposal

Navigate to the AI Review Queue (/admin/ai-review) to see pending proposals. Click Approve to apply the change or Reject to discard it.

## Reverting a Change

Applied proposals can be reverted within the undo window (default 7 days). Find the proposal in the review queue and click Revert.

## Bulk Operations

Proposals affecting more than 10 documents are flagged as bulk and require elevated approval. Adjust the threshold in AI Settings.
