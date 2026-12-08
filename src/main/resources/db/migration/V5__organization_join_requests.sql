CREATE TABLE organization_join_requests (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    org_id BIGINT NOT NULL REFERENCES orgs(id),
    requester_user_id BIGINT NOT NULL REFERENCES users(id),
    status VARCHAR(20) NOT NULL CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
    requested_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    reviewed_at TIMESTAMP,
    reviewed_by_user_id BIGINT REFERENCES users(id),
    CONSTRAINT ck_join_request_review_state CHECK (
        (status = 'PENDING' AND reviewed_at IS NULL AND reviewed_by_user_id IS NULL)
        OR
        (status IN ('APPROVED', 'REJECTED') AND reviewed_at IS NOT NULL AND reviewed_by_user_id IS NOT NULL)
    )
);

-- A user may submit a new request after rejection, but cannot stack pending requests.
CREATE UNIQUE INDEX uq_pending_join_request_per_user_org
    ON organization_join_requests (org_id, requester_user_id)
    WHERE status = 'PENDING';

CREATE INDEX ix_join_requests_org_status_requested
    ON organization_join_requests (org_id, status, requested_at);

CREATE INDEX ix_join_requests_requester_requested
    ON organization_join_requests (requester_user_id, requested_at DESC);
